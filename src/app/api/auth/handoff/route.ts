import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import {
  isRedisConfigured,
  kvGetJson,
  kvSetJsonWithTtl,
} from "@/lib/kvStore";
import {
  checkRateLimit,
  rateLimitResponse,
  readSessionFromRequest,
} from "@/lib/security";

const HANDOFF_TTL_SECONDS = 120;

export async function POST(req: Request) {
  const rateLimit = checkRateLimit(req, "auth_handoff", 10);
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit.retryAfterSec);

  if (!isRedisConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Hesap sunucusuna bağlanılamadı." },
      { status: 503 }
    );
  }

  try {
    const session = readSessionFromRequest(req);
    let email = session?.email?.trim().toLowerCase() || "";
    let userId = session?.userId || "";
    if (!email || !userId) {
      const credentials = (await req.json().catch(() => null)) as
        | { email?: string; password?: string }
        | null;
      const credentialEmail = String(credentials?.email || "").trim().toLowerCase();
      const account = credentialEmail
        ? await kvGetJson<{
            email?: string;
            password?: string;
            twoFactorEnabled?: boolean;
            profile?: { id?: string };
          }>(`accounts:${credentialEmail}`)
        : null;
      if (
        !account?.profile?.id ||
        account.email?.trim().toLowerCase() !== credentialEmail ||
        typeof credentials?.password !== "string" ||
        !credentials.password ||
        credentials.password !== account.password ||
        account.twoFactorEnabled
      ) {
        return NextResponse.json(
          { ok: false, error: "Oturum doğrulanamadı. Sitede yeniden giriş yap." },
          { status: 401 }
        );
      }
      email = credentialEmail;
      userId = account.profile.id;
    }

    const account = await kvGetJson<{
      email?: string;
      profile?: { id?: string };
    }>(`accounts:${email}`);
    if (
      !account?.profile?.id ||
      account.profile.id !== userId ||
      account.email?.toLowerCase() !== email
    ) {
      return NextResponse.json(
        { ok: false, error: "Oturum doğrulanamadı. Yeniden giriş yap." },
        { status: 401 }
      );
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await kvSetJsonWithTtl(`authHandoff:${tokenHash}`, {
      email,
      userId: account.profile.id,
    }, HANDOFF_TTL_SECONDS);

    return NextResponse.json({
      ok: true,
      deepLink: `versetone://auth?token=${token}`,
    });
  } catch (error) {
    console.error("Masaüstü giriş aktarımı oluşturulamadı.", error);
    return NextResponse.json(
      { ok: false, error: "Giriş aktarımı hazırlanamadı. Tekrar dene." },
      { status: 500 }
    );
  }
}
