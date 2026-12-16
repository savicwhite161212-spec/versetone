import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetJson, kvSetJson } from "@/lib/kvStore";
import { readSessionFromRequest } from "@/lib/security";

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
  if (!isRedisConfigured()) {
    return NextResponse.json({ ok: false, error: "Hesap sunucusu yapılandırılmamış." }, { status: 503 });
  }
  const session = readSessionFromRequest(req);
  if (!session?.email) {
    return NextResponse.json({ ok: false, error: "Önce giriş yapmalısın." }, { status: 401 });
  }
  try {
    const { enabled } = (await req.json()) as { enabled?: boolean };
    const account = await kvGetJson<{ email: string; profile: { id: string }; twoFactorEnabled?: boolean }>(
      `accounts:${session.email}`
    );
    if (!account) {
      return NextResponse.json({ ok: false, error: "Hesap bulunamadı." }, { status: 404 });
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
