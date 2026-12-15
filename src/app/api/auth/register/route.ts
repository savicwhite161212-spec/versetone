import { NextResponse } from "next/server";
import {
  isRedisConfigured,
  kvGetJson,
  kvSetJson,
  kvSetJsonIfAbsent,
  kvDeleteJsonIfValue,
  mergeById,
} from "@/lib/kvStore";
import { normalizeNickname } from "@/lib/nickname";
import {
  attachSessionCookie,
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/security";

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

    const res = NextResponse.json({ ok: true, account, existing: false });
    return attachSessionCookie(res, {
      userId: profile.id,
      email: cleanEmail,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Kayıt sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
