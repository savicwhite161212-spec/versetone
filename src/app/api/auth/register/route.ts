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
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/security";
import { sendVerificationEmail } from "@/lib/email";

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
    const { email, password, profile } = (await req.json()) as {
      email?: string;
      password?: string;
      profile?: { id?: string; nickname?: string };
    };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanNickname = String(profile?.nickname || "").trim();
    if (!cleanEmail || !profile?.id || !cleanNickname) {
      return NextResponse.json(
        { ok: false, error: "Eksik bilgi." },
        { status: 400 }
      );
    }
    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Şifre en az 8 karakter olmalı." },
        { status: 400 }
      );
    }
    if (
      cleanNickname.length < 3 ||
      cleanNickname.length > 20 ||
      !/^[A-Za-z0-9ğüşiöçĞÜŞİÖÇ._]+$/.test(cleanNickname)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Nickname 3-20 karakter olmalı ve yalnızca harf, rakam, nokta veya alt çizgi içermeli.",
        },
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
      emailVerified: false,
      twoFactorEnabled: false,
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

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await kvSetJsonWithTtl(`emailVerification:${cleanEmail}:register`, code, 600);
    const mailSent = await sendVerificationEmail(cleanEmail, code);
    if (!mailSent) {
      await kvDeleteJsonIfValue(`accounts:${cleanEmail}`, account);
      await kvDeleteJsonIfValue(nicknameKey, profile.id);
      await kvSetJson(
        "shared:registeredProfiles",
        profiles
      );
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
