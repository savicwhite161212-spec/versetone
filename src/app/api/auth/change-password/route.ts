import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetJson, kvSetJson } from "@/lib/kvStore";
import { readSessionFromRequest } from "@/lib/security";

export async function POST(req: Request) {
  if (!isRedisConfigured()) {
    return NextResponse.json({ ok: false, error: "Hesap sunucusu yapılandırılmamış." }, { status: 503 });
  }
  const session = readSessionFromRequest(req);
  if (!session?.email) {
    return NextResponse.json({ ok: false, error: "Önce giriş yapmalısın." }, { status: 401 });
  }
  try {
    const { currentPassword, newPassword } = (await req.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const account = await kvGetJson<{ email: string; password: string; profile: { id: string } }>(
      `accounts:${session.email}`
    );
    if (!account || account.password !== currentPassword) {
      return NextResponse.json({ ok: false, error: "Mevcut şifre hatalı." }, { status: 401 });
    }
    if (
      typeof newPassword !== "string" ||
      newPassword.length < 10 ||
      !/[A-ZÇĞİÖŞÜ]/.test(newPassword) ||
      !/[a-zçğıöşü]/.test(newPassword) ||
      !/\d/.test(newPassword) ||
      !/[^A-Za-z0-9çğıöşüÇĞİÖŞÜ\s]/.test(newPassword)
    ) {
      return NextResponse.json({ ok: false, error: "Yeni şifre güvenlik gereksinimlerini sağlamalı." }, { status: 400 });
    }
    await kvSetJson(`accounts:${session.email}`, { ...account, password: newPassword });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Hesap şifresi değiştirilemedi.", error);
    return NextResponse.json({ ok: false, error: "Şifre değiştirilemedi." }, { status: 500 });
  }
}
