import { NextResponse } from "next/server";
import {
  isRedisConfigured,
  kvGetJson,
  kvSetJson,
  kvSetJsonIfAbsent,
  kvSetJsonWithTtl,
  kvDeleteJsonIfValue,
  mergeById,
} from "@/lib/kvStore";
import { normalizeNickname } from "@/lib/nickname";
import {
  attachSessionCookie,
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/security";
import { sendVerificationEmail } from "@/lib/email";
import { getNicknameValidationErrors } from "@/lib/nickname";
import { LEGAL_DOCUMENT_VERSION } from "@/lib/legal";

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "auth_register", 20);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  if (!isRedisConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Upstash Redis yapılandırılmamış." },
      { status: 503 }
    );
  }

  try {
    const { email, password, profile, googleAccessToken, legalConsent } = (await req.json()) as {
      email?: string;
      password?: string;
      profile?: { id?: string; nickname?: string };
      googleAccessToken?: string;
      legalConsent?: { termsAccepted?: boolean; privacyAccepted?: boolean };
    };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanNickname = String(profile?.nickname || "").trim();
    const isGoogleSignup = password === "__google_oauth__";
    if (!cleanEmail || !profile?.id || !cleanNickname) {
      return NextResponse.json(
        { ok: false, error: "Eksik bilgi." },
        { status: 400 }
      );
    }
    if (!legalConsent?.termsAccepted || !legalConsent.privacyAccepted) {
      return NextResponse.json(
        { ok: false, error: "Kullanım koşulları ve gizlilik bildirimini kabul etmelisin." },
        { status: 400 }
      );
    }
    if (!isGoogleSignup && (typeof password !== "string" || password.length < 8)) {
      return NextResponse.json(
        { ok: false, error: "Şifre en az 8 karakter olmalı." },
        { status: 400 }
      );
    }
    if (isGoogleSignup) {
      if (typeof googleAccessToken !== "string" || !googleAccessToken) {
        return NextResponse.json(
          { ok: false, error: "Google hesabını doğrulayamadık. Yeniden dene." },
          { status: 401 }
        );
      }
      const googleResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${googleAccessToken}` },
        cache: "no-store",
      });
      if (!googleResponse.ok) {
        return NextResponse.json(
          { ok: false, error: "Google hesabını doğrulayamadık. Yeniden dene." },
          { status: 401 }
        );
      }
      const googleUser = (await googleResponse.json()) as {
        email?: string;
        email_verified?: boolean;
      };
      if (
        googleUser.email?.trim().toLowerCase() !== cleanEmail ||
        googleUser.email_verified !== true
      ) {
        return NextResponse.json(
          { ok: false, error: "Google e-posta adresi doğrulanamadı." },
          { status: 401 }
        );
      }
    }
    const nicknameErrors = getNicknameValidationErrors(cleanNickname);
    if (nicknameErrors.length > 0) {
      return NextResponse.json(
        { ok: false, error: nicknameErrors[0] },
        { status: 400 }
      );
    }

    const existing = await kvGetJson(`accounts:${cleanEmail}`);
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "Bu e-posta ile zaten bir hesap var." },
        { status: 409 }
      );
    }

    const profiles =
      (await kvGetJson<Array<{ id?: string; nickname?: string }>>(
        "shared:registeredProfiles"
      )) ?? [];
    const normalizedNickname = normalizeNickname(cleanNickname);
    if (
      profiles.some(
        (item) =>
          item?.id !== profile.id &&
          normalizeNickname(String(item?.nickname || "")) === normalizedNickname
      )
    ) {
      return NextResponse.json(
        { ok: false, error: "Bu nickname zaten kullanımda." },
        { status: 409 }
      );
    }

    const nicknameKey = `nickname:${normalizedNickname}`;
    const nicknameReserved = await kvSetJsonIfAbsent(
      nicknameKey,
      profile.id
    );
    if (!nicknameReserved) {
      const owner = await kvGetJson<string>(nicknameKey);
      if (owner !== profile.id) {
        return NextResponse.json(
          { ok: false, error: "Bu nickname zaten kullanımda." },
          { status: 409 }
        );
      }
    }

    const account = {
      id: `acc_${Date.now()}`,
      email: cleanEmail,
      password: password || "",
      authProvider: isGoogleSignup ? "google" : "email",
      emailVerified: isGoogleSignup,
      twoFactorEnabled: false,
      legalAcceptance: {
        termsVersion: LEGAL_DOCUMENT_VERSION,
        privacyVersion: LEGAL_DOCUMENT_VERSION,
        acceptedAt: new Date().toISOString(),
      },
      profile: { ...profile, nickname: cleanNickname },
    };
    const accountReserved = await kvSetJsonIfAbsent(
      `accounts:${cleanEmail}`,
      account
    );
    if (!accountReserved) {
      if (nicknameReserved) {
        await kvDeleteJsonIfValue(nicknameKey, profile.id);
      }
      return NextResponse.json(
        { ok: false, error: "Bu e-posta ile zaten bir hesap var." },
        { status: 409 }
      );
    }
    try {
      await kvSetJson(
        "shared:registeredProfiles",
        mergeById(profiles, [account.profile])
      );
    } catch (error) {
      await kvDeleteJsonIfValue(`accounts:${cleanEmail}`, account);
      if (nicknameReserved) {
        await kvDeleteJsonIfValue(nicknameKey, profile.id);
      }
      throw error;
    }

    if (isGoogleSignup) {
      const response = NextResponse.json({
        ok: true,
        account: { profile: account.profile },
      });
      return attachSessionCookie(response, {
        userId: profile.id,
        email: cleanEmail,
      });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await kvSetJsonWithTtl(`emailVerification:${cleanEmail}:register`, code, 600);
    const mailSent = await sendVerificationEmail(cleanEmail, code);
    if (!mailSent) {
      await kvDeleteJsonIfValue(`accounts:${cleanEmail}`, account);
      await kvDeleteJsonIfValue(nicknameKey, profile.id);
      await kvSetJson("shared:registeredProfiles", profiles);
      return NextResponse.json(
        {
          ok: false,
          error: "Hesap oluşturuldu ama doğrulama e-postası gönderilemedi. E-posta sağlayıcısını yapılandır.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json({
      ok: true,
      requiresVerification: true,
      email: cleanEmail,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Kayıt sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
