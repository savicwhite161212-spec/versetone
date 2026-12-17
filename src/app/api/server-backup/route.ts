import { NextResponse } from "next/server";
import { isRedisConfigured, kvGetJson, kvMGetJson } from "@/lib/kvStore";
import { checkRateLimit, rateLimitResponse, readSessionFromRequest } from "@/lib/security";

type DataRecord = Record<string, unknown>;

function isRecord(value: unknown): value is DataRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function hasUserId(value: unknown, userId: string): value is DataRecord {
  if (!isRecord(value)) return false;
  return [
    value.userId,
    value.authorId,
    value.ownerId,
    value.creatorId,
    value.fromUserId,
    value.toUserId,
    value.reporterId,
  ].some((id) => id === userId);
}

function belongsToConversation(value: unknown, userId: string): value is DataRecord {
  if (!isRecord(value)) return false;
  const memberIds = Array.isArray(value.memberIds) ? value.memberIds : [];
  return (
    memberIds.includes(userId) ||
    value.peerId === userId ||
    value.initiatorId === userId
  );
}

export async function GET(req: Request) {
  const rateLimit = checkRateLimit(req, "server_backup", 4);
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit.retryAfterSec);

  if (!isRedisConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Sunucu yedeği şu anda kullanılamıyor." },
      { status: 503 }
    );
  }

  const session = readSessionFromRequest(req);
  if (!session?.email || !session.userId) {
    return NextResponse.json(
      { ok: false, error: "Sunucu yedeği için giriş yapmalısın." },
      { status: 401 }
    );
  }

  try {
    const email = session.email.trim().toLowerCase();
    const account = await kvGetJson<{
      email?: string;
      profile?: { id?: string; [key: string]: unknown };
    }>(`accounts:${email}`);
    if (
      account?.email?.trim().toLowerCase() !== email ||
      account.profile?.id !== session.userId
    ) {
      return NextResponse.json(
        { ok: false, error: "Hesap doğrulanamadı. Yeniden giriş yap." },
        { status: 401 }
      );
    }

    const keys = [
      "shared:posts",
      "shared:playlists",
      "shared:friendRequests",
      "shared:conversations",
      "shared:supportTickets",
      "shared:communityRooms",
      "shared:xpByUser",
      "shared:registeredProfiles",
      "shared:reports",
    ];
    const [
      postsValue,
      playlistsValue,
      requestsValue,
      conversationsValue,
      ticketsValue,
      roomsValue,
      xpValue,
      profilesValue,
      reportsValue,
    ] =
      await kvMGetJson<unknown>(keys);

    const registeredProfile = Array.isArray(profilesValue)
      ? profilesValue.find(
          (item): item is DataRecord =>
            isRecord(item) && item.id === session.userId
        )
      : undefined;
    const posts = Array.isArray(postsValue)
      ? postsValue.filter((item) => hasUserId(item, session.userId) && item.authorId === session.userId)
      : [];
    const playlists = Array.isArray(playlistsValue)
      ? playlistsValue.filter((item) => hasUserId(item, session.userId) && item.authorId === session.userId)
      : [];
    const friendRequests = Array.isArray(requestsValue)
      ? requestsValue.filter((item) => hasUserId(item, session.userId))
      : [];
    const conversations = Array.isArray(conversationsValue)
      ? conversationsValue.filter((item) => belongsToConversation(item, session.userId))
      : [];
    const supportTickets = Array.isArray(ticketsValue)
      ? ticketsValue.filter((item) => hasUserId(item, session.userId))
      : [];
    const reports = Array.isArray(reportsValue)
      ? reportsValue.filter((item) => hasUserId(item, session.userId))
      : [];
    const communityRooms = Array.isArray(roomsValue)
      ? roomsValue
          .filter(
            (item) =>
              hasUserId(item, session.userId) ||
              (isRecord(item) &&
                Array.isArray(item.memberIds) &&
                item.memberIds.includes(session.userId))
          )
          .map((item) => {
            if (!isRecord(item)) return item;
            const room = { ...item };
            delete room.passcode;
            return room;
          })
      : [];
    const xpByUser =
      isRecord(xpValue) && session.userId in xpValue
        ? { [session.userId]: xpValue[session.userId] }
        : {};
    const userVault = await kvGetJson(`vault:${email}`);

    const backup = {
      version: 1,
      createdAt: new Date().toISOString(),
      account: {
        email,
        profile: registeredProfile ?? account.profile,
      },
      data: {
        userVault,
        posts,
        playlists,
        friendRequests,
        conversations,
        supportTickets,
        reports,
        communityRooms,
        xpByUser,
      },
    };
    if (Buffer.byteLength(JSON.stringify(backup), "utf8") > 15 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Sunucu yedeği boyut sınırını aşıyor." },
        { status: 413 }
      );
    }

    return NextResponse.json(
      { ok: true, backup },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Hesap verilerinin sunucu yedeği alınamadı.", error);
    return NextResponse.json(
      { ok: false, error: "Sunucu yedeği alınamadı. Daha sonra tekrar dene." },
      { status: 500 }
    );
  }
}
