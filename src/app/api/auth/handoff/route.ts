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

  const session = readSessionFromRequest(req);
  if (!session?.email || !session.userId) {
    return NextResponse.json(
      { ok: false, error: "Uygulamaya aktarım için önce giriş yapmalısın." },
      { status: 401 }
    );
  }

  try {
    const email = session.email.trim().toLowerCase();
    const account = await kvGetJson<{
      email?: string;
      profile?: { id?: string };
    }>(`accounts:${email}`);
    if (
      !account?.profile?.id ||
      account.profile.id !== session.userId ||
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
