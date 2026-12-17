import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import {
  isRedisConfigured,
  kvGetDeleteJson,
  kvGetJson,
  kvSetJson,
  kvSetJsonWithTtl,
} from "@/lib/kvStore";
import { sendVerificationEmail } from "@/lib/email";
import { checkRateLimit, rateLimitResponse, readSessionFromRequest } from "@/lib/security";

export async function GET(req: Request) {
  if (!isRedisConfigured()) {
    return NextResponse.json({ ok: false, enabled: false }, { status: 503 });
  }
  const session = readSessionFromRequest(req);
  if (!session?.email) {
    return NextResponse.json({ ok: false, enabled: false }, { status: 401 });
  }
  const account = await kvGetJson<{ twoFactorEnabled?: boolean }>(
    `accounts:${session.email}`
  );
  return NextResponse.json({ ok: true, enabled: Boolean(account?.twoFactorEnabled) });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "auth_two_factor", 10);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  if (!isRedisConfigured()) {
    return NextResponse.json({ ok: false, error: "Hesap sunucusu yapılandırılmamış." }, { status: 503 });
  }
  const session = readSessionFromRequest(req);
  if (!session?.email) {
    return NextResponse.json({ ok: false, error: "Önce giriş yapmalısın." }, { status: 401 });
  }
  try {
    const { enabled, code } = (await req.json()) as {
      enabled?: boolean;
      code?: string;
    };
    const account = await kvGetJson<{ email: string; profile: { id: string }; twoFactorEnabled?: boolean }>(
      `accounts:${session.email}`
    );
    if (!account || account.email.trim().toLowerCase() !== session.email.trim().toLowerCase() ||
      account.profile.id !== session.userId) {
      return NextResponse.json({ ok: false, error: "Hesap bulunamadı." }, { status: 404 });
    }
    if (enabled) {
      if (!code) {
        const verificationCode = String(randomInt(100000, 1000000));
        await kvSetJsonWithTtl(
          `emailVerification:${session.email.trim().toLowerCase()}:two-factor`,
          verificationCode,
          600
        );
        const sent = await sendVerificationEmail(session.email, verificationCode);
        if (!sent) {
          return NextResponse.json(
            { ok: false, error: "Doğrulama e-postası gönderilemedi." },
            { status: 503 }
          );
        }
        return NextResponse.json({ ok: true, verificationRequired: true });
      }
      if (!/^\d{6}$/.test(code)) {
        return NextResponse.json({ ok: false, error: "Geçersiz doğrulama kodu." }, { status: 400 });
      }
      const expectedCode = await kvGetDeleteJson<string>(
        `emailVerification:${session.email.trim().toLowerCase()}:two-factor`
      );
      if (expectedCode !== code) {
        return NextResponse.json(
          { ok: false, error: "Kod hatalı veya süresi dolmuş." },
          { status: 401 }
        );
      }
    }
    await kvSetJson(`accounts:${session.email}`, {
      ...account,
      twoFactorEnabled: Boolean(enabled),
    });
    return NextResponse.json({ ok: true, enabled: Boolean(enabled) });
  } catch (error) {
    console.error("İki adımlı doğrulama ayarı değiştirilemedi.", error);
    return NextResponse.json({ ok: false, error: "Ayar değiştirilemedi." }, { status: 500 });
  }
}
