import { NextResponse } from "next/server";
import {
  isRedisConfigured,
  kvDelete,
  kvDeleteJsonIfValue,
  kvGetJson,
  kvSetJson,
} from "@/lib/kvStore";
import { normalizeNickname } from "@/lib/nickname";
import { readSessionFromRequest, SESSION_COOKIE_NAME } from "@/lib/security";

type RecordItem = { id?: string; [key: string]: unknown };

export async function GET(req: Request) {
  const session = readSessionFromRequest(req);
  if (!session?.email || !session.userId || !isRedisConfigured()) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const email = session.email.trim().toLowerCase();
  const account = await kvGetJson<{
    email?: string;
    profile?: { id?: string; [key: string]: unknown };
  }>(`accounts:${email}`);
  if (
    !account?.profile?.id ||
    account.profile.id !== session.userId ||
    account.email?.toLowerCase() !== email
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  return NextResponse.json({
    ok: true,
    email,
    profile: { ...account.profile, email },
  });
}

function isOwnedBy(item: RecordItem, userId: string): boolean {
  return (
    item.authorId === userId ||
    item.userId === userId ||
    item.reporterId === userId ||
    item.fromUserId === userId ||
    item.toUserId === userId
  );
}

export async function DELETE(req: Request) {
  const session = readSessionFromRequest(req);
  if (!session?.userId || !session.email) {
    return NextResponse.json(
      { ok: false, error: "Hesabı silmek için tekrar giriş yapmalısın." },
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
    const userId = session.userId;
    const email = session.email.trim().toLowerCase();
    const account = await kvGetJson<{
      email?: string;
      profile?: { id?: string; nickname?: string };
    }>(`accounts:${email}`);
    const profiles =
      (await kvGetJson<Array<{ id?: string; nickname?: string }>>(
        "shared:registeredProfiles"
      )) ?? [];
    const profile = profiles.find((item) => item.id === userId);

    if (
      account?.profile?.id !== userId &&
      (!profile || !("email" in profile) || (profile as { email?: string }).email?.toLowerCase() !== email)
    ) {
      return NextResponse.json(
        { ok: false, error: "Oturum ile hesap eşleşmiyor." },
        { status: 403 }
      );
    }

    const posts = (await kvGetJson<RecordItem[]>("shared:posts")) ?? [];
    const conversations =
      (await kvGetJson<RecordItem[]>("shared:conversations")) ?? [];
    const rooms =
      (await kvGetJson<RecordItem[]>("shared:communityRooms")) ?? [];
    const playlists =
      (await kvGetJson<RecordItem[]>("shared:playlists")) ?? [];
    const friendRequests =
      (await kvGetJson<RecordItem[]>("shared:friendRequests")) ?? [];
    const reports =
      (await kvGetJson<RecordItem[]>("shared:reports")) ?? [];
    const tickets =
      (await kvGetJson<RecordItem[]>("shared:supportTickets")) ?? [];
    const xp =
      (await kvGetJson<Record<string, number>>("shared:xpByUser")) ?? {};
    const deviceIds =
      (await kvGetJson<Record<string, string[]>>("shared:userDeviceIds")) ?? {};

    const updatedPosts = posts
      .filter((post) => post.authorId !== userId)
      .map((post) => ({
        ...post,
        likes: Array.isArray(post.likes)
          ? (post.likes as string[]).filter((id) => id !== userId)
          : [],
        comments: Array.isArray(post.comments)
          ? (post.comments as RecordItem[]).filter(
              (comment) => comment.userId !== userId
            )
          : [],
        highlights: Array.isArray(post.highlights)
          ? (post.highlights as RecordItem[]).filter(
              (highlight) => highlight.userId !== userId
            )
          : [],
        repostedBy: Array.isArray(post.repostedBy)
          ? (post.repostedBy as string[]).filter((id) => id !== userId)
          : [],
      }));
    const updatedConversations = conversations.flatMap((conversation) => {
      const members = Array.isArray(conversation.memberIds)
        ? (conversation.memberIds as string[]).filter((id) => id !== userId)
        : [];
      if (
        !conversation.isGroup &&
        (conversation.initiatorId === userId || conversation.peerId === userId)
      ) {
        return [];
      }
      if (conversation.isGroup && members.length === 0) return [];
      return [
        {
          ...conversation,
          memberIds: members,
          messages: Array.isArray(conversation.messages)
            ? (conversation.messages as RecordItem[]).filter(
                (message) => message.senderId !== userId
              )
            : [],
        },
      ];
    });
    const updatedRooms = rooms
      .filter((room) => room.ownerId !== userId)
      .map((room) => ({
        ...room,
        memberIds: Array.isArray(room.memberIds)
          ? (room.memberIds as string[]).filter((id) => id !== userId)
          : [],
        participantIds: Array.isArray(room.participantIds)
          ? (room.participantIds as string[]).filter((id) => id !== userId)
          : [],
        messages: Array.isArray(room.messages)
          ? (room.messages as RecordItem[]).filter(
              (message) => message.userId !== userId
            )
          : [],
      }));

    await Promise.all([
      kvDelete(`accounts:${email}`),
      kvSetJson(
        "shared:registeredProfiles",
        profiles.filter((item) => item.id !== userId)
      ),
      kvSetJson("shared:posts", updatedPosts),
      kvSetJson(
        "shared:playlists",
        playlists.filter((playlist) => playlist.authorId !== userId)
      ),
      kvSetJson(
        "shared:friendRequests",
        friendRequests.filter((request) => !isOwnedBy(request, userId))
      ),
      kvSetJson("shared:conversations", updatedConversations),
      kvSetJson("shared:communityRooms", updatedRooms),
      kvSetJson(
        "shared:reports",
        reports.filter((report) => !isOwnedBy(report, userId))
      ),
      kvSetJson(
        "shared:supportTickets",
        tickets.filter((ticket) => !isOwnedBy(ticket, userId))
      ),
      kvSetJson("shared:xpByUser", Object.fromEntries(
        Object.entries(xp).filter(([id]) => id !== userId)
      )),
      kvSetJson("shared:userDeviceIds", Object.fromEntries(
        Object.entries(deviceIds).filter(([id]) => id !== userId)
      )),
    ]);

    if (profile?.nickname) {
      await kvDeleteJsonIfValue(
        `nickname:${normalizeNickname(profile.nickname)}`,
        userId
      );
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Hesap silinirken sunucu hatası oluştu." },
      { status: 500 }
    );
  }
}
