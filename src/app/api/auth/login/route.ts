import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetJson, kvSetJsonWithTtl } from "@/lib/kvStore";
import { sendVerificationEmail } from "@/lib/email";
import {
  attachSessionCookie,
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/security";

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "auth_login", 20);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  if (!isRedisConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Upstash Redis yapılandırılmamış." },
      { status: 503 }
    );
  }

  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const account = await kvGetJson<{
      email: string;
      password: string;
      authProvider?: "email" | "google";
      profile: { id?: string };
      twoFactorEnabled?: boolean;
      emailVerified?: boolean;
    }>(`accounts:${cleanEmail}`);

    if (
      !account ||
      account.authProvider === "google" ||
      account.password === "__google_oauth__" ||
      account.password !== password
    ) {
      return NextResponse.json(
        { ok: false, error: "E-posta veya şifre hatalı." },
        { status: 401 }
      );
    }

    if (account.twoFactorEnabled) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      await kvSetJsonWithTtl(
        `emailVerification:${cleanEmail}:two-factor`,
        code,
        600
      );
      const sent = await sendVerificationEmail(cleanEmail, code);
      if (!sent) {
        return NextResponse.json(
          { ok: false, error: "İki adımlı doğrulama kodu e-postaya gönderilemedi." },
          { status: 503 }
        );
      }
      return NextResponse.json({
        ok: false,
        requiresTwoFactor: true,
        email: cleanEmail,
      });
    }

    const res = NextResponse.json({ ok: true, account });
    return attachSessionCookie(res, {
      userId: account.profile?.id || cleanEmail,
      email: cleanEmail,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Giriş sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
