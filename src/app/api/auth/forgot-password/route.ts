import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetJson, kvSetJsonWithTtl } from "@/lib/kvStore";
import { sendVerificationEmail } from "@/lib/email";
import { checkRateLimit, rateLimitResponse } from "@/lib/security";

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "auth_forgot", 10);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);
  if (!isRedisConfigured()) {
    return NextResponse.json({ ok: false, error: "Hesap sunucusu yapılandırılmamış." }, { status: 503 });
  }
  try {
    const { email } = (await req.json()) as { email?: string };
    const cleanEmail = String(email || "").trim().toLowerCase();
    const account = await kvGetJson<{ email: string }>(`accounts:${cleanEmail}`);
    if (!account) {
      return NextResponse.json({ ok: true });
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await kvSetJsonWithTtl(`emailVerification:${cleanEmail}:password-reset`, code, 600);
    const sent = await sendVerificationEmail(cleanEmail, code);
    if (!sent) {
      return NextResponse.json({ ok: false, error: "Şifre sıfırlama e-postası gönderilemedi." }, { status: 503 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Şifre sıfırlama isteği oluşturulamadı.", error);
    return NextResponse.json({ ok: false, error: "Sıfırlama isteği başarısız." }, { status: 500 });
  }
}
