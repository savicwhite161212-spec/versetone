import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetDeleteJson, kvGetJson } from "@/lib/kvStore";
import {
  attachSessionCookie,
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/security";

export async function POST(req: Request) {
  const rateLimit = checkRateLimit(req, "auth_handoff_redeem", 10);
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit.retryAfterSec);

  if (!isRedisConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Hesap sunucusuna bağlanılamadı." },
      { status: 503 }
    );
  }

  try {
    const { token } = (await req.json()) as { token?: string };
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return NextResponse.json(
        { ok: false, error: "Giriş aktarım bağlantısı geçersiz." },
        { status: 400 }
      );
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const handoff = await kvGetDeleteJson<{ email?: string; userId?: string }>(
      `authHandoff:${tokenHash}`
    );
    if (!handoff?.email || !handoff.userId) {
      return NextResponse.json(
        { ok: false, error: "Giriş bağlantısının süresi dolmuş veya kullanılmış." },
        { status: 401 }
      );
    }

    const email = handoff.email.trim().toLowerCase();
    const account = await kvGetJson<{
      email?: string;
      profile?: { id?: string; email?: string; [key: string]: unknown };
    }>(`accounts:${email}`);
    if (
      !account?.profile?.id ||
      account.profile.id !== handoff.userId ||
      account.email?.toLowerCase() !== email
    ) {
      return NextResponse.json(
        { ok: false, error: "Hesap doğrulanamadı. Yeniden giriş yap." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      account: {
        email,
        profile: { ...account.profile, email },
      },
    });
    return attachSessionCookie(response, {
      userId: account.profile.id,
      email,
    });
  } catch (error) {
    console.error("Masaüstü giriş aktarımı doğrulanamadı.", error);
    return NextResponse.json(
      { ok: false, error: "Giriş aktarımı tamamlanamadı. Tekrar dene." },
      { status: 500 }
    );
  }
}
