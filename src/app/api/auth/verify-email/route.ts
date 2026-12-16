import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetJson, kvSetJson, kvGetDeleteJson } from "@/lib/kvStore";
import { attachSessionCookie, checkRateLimit, rateLimitResponse } from "@/lib/security";

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "auth_verify", 20);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  if (!isRedisConfigured()) {
    return NextResponse.json({ ok: false, error: "Hesap sunucusu yapılandırılmamış." }, { status: 503 });
  }

  try {
    const { email, code, purpose, password } = (await req.json()) as {
      email?: string;
      code?: string;
      purpose?: "register" | "password-reset" | "two-factor";
      password?: string;
    };
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !/^\d{6}$/.test(String(code || ""))) {
      return NextResponse.json({ ok: false, error: "Geçersiz doğrulama bilgisi." }, { status: 400 });
    }
    const verifiedPurpose =
      purpose === "password-reset"
        ? "password-reset"
        : purpose === "two-factor"
          ? "two-factor"
          : "register";
    const stored = await kvGetDeleteJson<string>(
      `emailVerification:${cleanEmail}:${verifiedPurpose}`
    );
    if (!stored || stored !== code) {
      return NextResponse.json({ ok: false, error: "Kod hatalı veya süresi dolmuş." }, { status: 401 });
    }

    const account = await kvGetJson<{
      email: string;
      password: string;
      emailVerified?: boolean;
      twoFactorEnabled?: boolean;
      profile: { id: string; nickname: string };
    }>(`accounts:${cleanEmail}`);
    if (!account) {
      return NextResponse.json({ ok: false, error: "Hesap bulunamadı." }, { status: 404 });
    }

    if (verifiedPurpose === "password-reset") {
      if (
        typeof password !== "string" ||
        password.length < 10 ||
        !/[A-ZÇĞİÖŞÜ]/.test(password) ||
        !/[a-zçğıöşü]/.test(password) ||
        !/\d/.test(password) ||
        !/[^A-Za-z0-9çğıöşüÇĞİÖŞÜ\s]/.test(password)
      ) {
        await kvSetJson(`emailVerification:${cleanEmail}:password-reset`, code);
        return NextResponse.json({ ok: false, error: "Yeni şifre güvenlik gereksinimlerini sağlamalı." }, { status: 400 });
      }
      await kvSetJson(`accounts:${cleanEmail}`, { ...account, password });
    }

    if (verifiedPurpose === "register") {
      await kvSetJson(`accounts:${cleanEmail}`, { ...account, emailVerified: true });
    }

    const nextAccount = await kvGetJson<typeof account>(`accounts:${cleanEmail}`);
    if (!nextAccount) {
      return NextResponse.json({ ok: false, error: "Oturum açılamadı." }, { status: 500 });
    }
    const res = NextResponse.json({
      ok: true,
      account: nextAccount,
    });
    return attachSessionCookie(res, {
      userId: nextAccount.profile.id,
      email: cleanEmail,
    });
  } catch (error) {
    console.error("E-posta doğrulaması tamamlanamadı.", error);
    return NextResponse.json({ ok: false, error: "Doğrulama sırasında hata oluştu." }, { status: 500 });
  }
}
