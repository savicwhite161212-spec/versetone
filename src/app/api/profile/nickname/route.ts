import { NextResponse } from "next/server";
import {
  isRedisConfigured,
  kvDeleteJsonIfValue,
  kvGetJson,
  kvSetJson,
  kvSetJsonIfAbsent,
} from "@/lib/kvStore";
import { normalizeNickname } from "@/lib/nickname";
import { readSessionFromRequest } from "@/lib/security";

type StoredProfile = {
  id: string;
  email?: string;
  nickname: string;
  username?: string;
  [key: string]: unknown;
};

export async function POST(req: Request) {
  const session = readSessionFromRequest(req);
  if (!session?.userId || !session.email) {
    return NextResponse.json(
      { ok: false, error: "Nickname değiştirmek için giriş yapmalısın." },
      { status: 401 }
    );
  }
  if (!isRedisConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Ortak veritabanı şu an kullanılamıyor." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as { nickname?: string };
    const nickname = String(body.nickname || "").trim();
    if (
      nickname.length < 3 ||
      nickname.length > 20 ||
      !/^[A-Za-z0-9ğüşiöçĞÜŞİÖÇ._]+$/.test(nickname)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Nickname 3-20 karakter olmalı ve yalnızca harf, rakam, nokta veya alt çizgi içermeli.",
        },
        { status: 400 }
      );
    }

    const cleanEmail = session.email.trim().toLowerCase();
    const account = await kvGetJson<{
      email?: string;
      profile?: StoredProfile;
    }>(`accounts:${cleanEmail}`);
    const profiles =
      (await kvGetJson<StoredProfile[]>("shared:registeredProfiles")) ?? [];
    const profile =
      profiles.find((item) => item.id === session.userId) ||
      (account?.profile?.id === session.userId ? account.profile : undefined);

    if (
      !profile ||
      (profile.email && profile.email.trim().toLowerCase() !== cleanEmail)
    ) {
      return NextResponse.json(
        { ok: false, error: "Hesap profili doğrulanamadı." },
        { status: 403 }
      );
    }

    const normalized = normalizeNickname(nickname);
    const conflict = profiles.find(
      (item) =>
        item.id !== profile.id &&
        normalizeNickname(String(item.nickname || "")) === normalized
    );
    if (conflict) {
      return NextResponse.json(
        { ok: false, error: "Bu nickname zaten kullanımda." },
        { status: 409 }
      );
    }

    const newKey = `nickname:${normalized}`;
    const reserved = await kvSetJsonIfAbsent(newKey, profile.id);
    if (!reserved) {
      const owner = await kvGetJson<string>(newKey);
      if (owner !== profile.id) {
        return NextResponse.json(
          { ok: false, error: "Bu nickname zaten kullanımda." },
          { status: 409 }
        );
      }
    }

    const updatedProfile: StoredProfile = {
      ...profile,
      nickname,
      username:
        nickname
          .toLocaleLowerCase("tr-TR")
          .replace(/[^a-z0-9ğüşıöç]+/g, "_")
          .replace(/^_|_$/g, "") || "persona",
    };
    const updatedProfiles = profiles.some((item) => item.id === profile.id)
      ? profiles.map((item) =>
          item.id === profile.id ? updatedProfile : item
        )
      : [...profiles, updatedProfile];

    await kvSetJson("shared:registeredProfiles", updatedProfiles);
    if (account) {
      await kvSetJson(`accounts:${cleanEmail}`, {
        ...account,
        profile: { ...account.profile, ...updatedProfile },
      });
    }

    const previousKey = `nickname:${normalizeNickname(profile.nickname)}`;
    if (previousKey !== newKey) {
      await kvDeleteJsonIfValue(previousKey, profile.id);
    }

    return NextResponse.json({ ok: true, profile: updatedProfile });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Nickname güncellenirken sunucu hatası oluştu." },
      { status: 500 }
    );
  }
}
