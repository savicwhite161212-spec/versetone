"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowUp, Ban, MessageCircle, Search, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MOOD_TAGS } from "@/lib/constants";
import { AppImage } from "./AppImage";
import { HamburgerDrawer } from "./HamburgerDrawer";
import { NicknameGateModal } from "./NicknameGateModal";
import { CreatePostModal } from "./CreatePostModal";
import { ReportModal } from "./ReportModal";
import { PostCard } from "./PostCard";
import { GlobalMiniPlayer } from "./GlobalMiniPlayer";
import { ListeningRoomAudioHost } from "./ListeningRoomAudioHost";
import { VoiceCallPanel } from "./VoiceCallPanel";
import { ServerBackupSync } from "./ServerBackupSync";

const SectionLoading = () => (
  <div
    role="status"
    className="flex min-h-[45vh] items-center justify-center text-xs text-gray-400"
  >
    <span className="animate-pulse">Bölüm yükleniyor…</span>
  </div>
);

const DiscoverView = dynamic(() =>
  import("./DiscoverView").then((module) => module.DiscoverView), {
    loading: SectionLoading,
  }
);
const ProfileView = dynamic(() =>
  import("./ProfileView").then((module) => module.ProfileView), {
    loading: SectionLoading,
  }
);
const PrivateNotesView = dynamic(() =>
  import("./PrivateNotesView").then((module) => module.PrivateNotesView), {
    loading: SectionLoading,
  }
);
const ChatAndRoomView = dynamic(() =>
  import("./ChatAndRoomView").then((module) => module.ChatAndRoomView), {
    loading: SectionLoading,
  }
);
const CommunitiesView = dynamic(() =>
  import("./CommunitiesView").then((module) => module.CommunitiesView), {
    loading: SectionLoading,
  }
);
const QuestsView = dynamic(() =>
  import("./QuestsView").then((module) => module.QuestsView), {
    loading: SectionLoading,
  }
);
const SettingsView = dynamic(() =>
  import("./SettingsView").then((module) => module.SettingsView), {
    loading: SectionLoading,
  }
);
const AdminPanelView = dynamic(() =>
  import("./AdminPanelView").then((module) => module.AdminPanelView), {
    loading: SectionLoading,
  }
);
const PlaylistsView = dynamic(() =>
  import("./PlaylistsView").then((module) => module.PlaylistsView), {
    loading: SectionLoading,
  }
);
const NotificationsView = dynamic(() =>
  import("./NotificationsView").then((module) => module.NotificationsView), {
    loading: SectionLoading,
  }
);

export function AppShell() {
  const {
    activeSection,
    setActiveSection,
    activeConversationId,
    setActiveConversationId,
    activeSubTab,
    setActiveSubTab,
    posts,
    users,
    conversations,
    currentUser,
    isGuest,
    isAppReady,
    isRemoteLoaded,
    desktopNotificationsEnabled,
    doNotDisturb,
    muteUiSounds,
    mutedConvIds,
    openProfile,
    savedPostIds,
    feedBackgroundUrl,
    feedBgDim,
    friendIds,
    blockedUserIds,
    resolvedTheme,
    toastMessage,
    searchQuery,
    setSearchQuery,
    currentBanInfo,
    isAdmin,
    desktopHandoffLink,
    setDesktopHandoffLink,
  } = useApp();

  const feedScope = activeSubTab === "friends" ? "FRIENDS" : "GENEL";
  const [moodFilter, setMoodFilter] = useState<string>("ALL");
  const [tagSearchInput, setTagSearchInput] = useState<string>("");
  const [feedSort, setFeedSort] = useState<"NEWEST" | "POPULAR" | "MUSIC">("NEWEST");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [incomingMessageToasts, setIncomingMessageToasts] = useState<
    {
      id: string;
      conversationId: string;
      sender: string;
      preview: string;
      conversationLabel: string;
    }[]
  >([]);
  const previousMessagesRef = useRef<Map<string, Set<string>> | null>(null);
  const previousMessageUserRef = useRef<string | null>(null);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const [showStartupScreen, setShowStartupScreen] = useState(true);
  const [startupLeaving, setStartupLeaving] = useState(false);
  const [startupPhase, setStartupPhase] = useState(0);
  const startupStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showStartupScreen) return;
    const timers = [
      window.setTimeout(() => setStartupPhase(1), 420),
      window.setTimeout(() => setStartupPhase(2), 820),
    ];
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [showStartupScreen]);

  useEffect(() => {
    if (startupStartedAtRef.current === null) {
      startupStartedAtRef.current = Date.now();
    }
    if (!isAppReady) return;
    if (!isGuest && !isRemoteLoaded) {
      const fallbackTimer = window.setTimeout(
        () => setStartupLeaving(true),
        8000
      );
      return () => window.clearTimeout(fallbackTimer);
    }
    const delay = Math.max(
      0,
      1100 - (Date.now() - startupStartedAtRef.current)
    );
    const leaveTimer = window.setTimeout(() => setStartupLeaving(true), delay);
    return () => window.clearTimeout(leaveTimer);
  }, [isAppReady, isGuest, isRemoteLoaded]);

  useEffect(() => {
    if (!startupLeaving) return;
    const hideTimer = window.setTimeout(() => setShowStartupScreen(false), 420);
    return () => window.clearTimeout(hideTimer);
  }, [startupLeaving]);

  useEffect(() => {
    if (!isAppReady || (!isGuest && !isRemoteLoaded)) return;
    const nextMessages = new Map(
      conversations.map((conversation) => [
        conversation.id,
        new Set(conversation.messages.map((message) => message.id)),
      ])
    );
    const accountChanged =
      previousMessageUserRef.current !== null &&
      previousMessageUserRef.current !== currentUser.id;
    if (previousMessagesRef.current === null || accountChanged) {
      previousMessagesRef.current = nextMessages;
      previousMessageUserRef.current = currentUser.id;
      if (accountChanged) {
        for (const timer of toastTimersRef.current.values()) clearTimeout(timer);
        toastTimersRef.current.clear();
        // Account-specific message previews must not survive sign-out.
        setIncomingMessageToasts([]);
      }
      return;
    }

    const previousMessages = previousMessagesRef.current;
    previousMessagesRef.current = nextMessages;
    if (isGuest) return;

    const newMessages = conversations.flatMap((conversation) =>
      conversation.status === "REJECTED"
        ? []
        : conversation.messages
            .filter(
              (message) =>
                message.senderId !== currentUser.id &&
                !previousMessages
                  .get(conversation.id)
                  ?.has(message.id)
            )
            .map((message) => ({
              id: `${conversation.id}:${message.id}`,
              messageId: message.id,
              conversationId: conversation.id,
              sender:
                message.senderNickname ||
                users.find((user) => user.id === message.senderId)?.nickname ||
                "Yeni mesaj",
              preview:
                message.body ||
                message.track?.title ||
                message.attachment?.name ||
                "Sana yeni bir mesaj gönderdi.",
              conversationLabel: conversation.isGroup
                ? conversation.groupName || "Grup sohbeti"
                : "Sohbet",
            }))
    );
    if (newMessages.length === 0) return;

    const visibleToasts = newMessages.filter(
      (message) =>
        typeof document !== "undefined" &&
        (document.hidden ||
          !document.hasFocus() ||
          activeSection !== "CHAT" ||
          activeConversationId !== message.conversationId)
    );
    setIncomingMessageToasts((previous) =>
      [...previous, ...visibleToasts].slice(-4)
    );
    const desktop = window.versetoneDesktop;
    if (desktop?.isDesktopApp && desktopNotificationsEnabled && !doNotDisturb) {
      const latestByConversation = new Map(
        newMessages
          .filter(
            (message) =>
              !mutedConvIds.includes(message.conversationId) &&
              (typeof document !== "undefined" &&
                (document.hidden ||
                  !document.hasFocus() ||
                  activeSection !== "CHAT" ||
                  activeConversationId !== message.conversationId))
          )
          .map((message) => [message.conversationId, message])
      );
      for (const message of [...latestByConversation.values()].slice(-3)) {
        desktop.showMessageNotification({
          conversationId: message.conversationId,
          messageId: message.messageId,
          title: message.sender,
          body:
            message.conversationLabel === "Sohbet"
              ? `Sana yeni mesaj gönderdi: ${message.preview}`
              : `${message.conversationLabel}: ${message.preview}`,
          silent: muteUiSounds,
          activeSection,
          activeConversationId,
        });
      }
    }
    for (const message of newMessages) {
      const oldTimer = toastTimersRef.current.get(message.id);
      if (oldTimer) clearTimeout(oldTimer);
      const timer = setTimeout(() => {
        setIncomingMessageToasts((previous) =>
          previous.filter((toast) => toast.id !== message.id)
        );
        toastTimersRef.current.delete(message.id);
      }, 6500);
      toastTimersRef.current.set(message.id, timer);
    }
  }, [
    isAppReady,
    isRemoteLoaded,
    isGuest,
    currentUser.id,
    conversations,
    users,
    desktopNotificationsEnabled,
    doNotDisturb,
    muteUiSounds,
    mutedConvIds,
    activeSection,
    activeConversationId,
  ]);

  useEffect(() => {
    const desktop = window.versetoneDesktop;
    if (!desktop?.isDesktopApp) return;
    desktop.setNotificationContext({
      userId: !isGuest && isRemoteLoaded ? currentUser.id : null,
      enabled: desktopNotificationsEnabled,
      doNotDisturb,
      silent: muteUiSounds,
      mutedConversationIds: mutedConvIds,
    });
  }, [
    currentUser.id,
    isGuest,
    isRemoteLoaded,
    desktopNotificationsEnabled,
    doNotDisturb,
    muteUiSounds,
    mutedConvIds,
  ]);

  useEffect(() => {
    const desktop = window.versetoneDesktop;
    if (!desktop?.isDesktopApp) return;
    return desktop.onOpenConversation((conversationId) => {
      setActiveConversationId(conversationId);
      setActiveSection("CHAT");
    });
  }, [setActiveConversationId, setActiveSection]);

  useEffect(
    () => () => {
      for (const timer of toastTimersRef.current.values()) clearTimeout(timer);
      toastTimersRef.current.clear();
    },
    []
  );

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const allFeedTags = React.useMemo(
    () =>
      Array.from(
        new Set([
          ...MOOD_TAGS,
          ...posts.flatMap((p) =>
            p.status === "PUBLISHED" ? p.moodTags : []
          ),
        ])
      ),
    [posts]
  );

  const matchedProfiles = React.useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return users.filter(
      (u) =>
        u.nickname.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q)
    );
  }, [searchQuery, users]);

  const publicPosts = React.useMemo(
    () =>
      posts.filter(
        (p) =>
          p.status === "PUBLISHED" && !blockedUserIds.includes(p.authorId)
      ),
    [posts, blockedUserIds]
  );
  const scopedPosts = React.useMemo(
    () =>
      feedScope === "FRIENDS"
        ? publicPosts.filter((p) => friendIds.includes(p.authorId))
        : publicPosts,
    [feedScope, publicPosts, friendIds]
  );
  const focusedPostId =
    activeSection === "FEED" && activeSubTab?.startsWith("post/")
      ? activeSubTab.slice(5)
      : null;

  const filteredPosts = React.useMemo(
    () =>
      scopedPosts.filter((p) => {
        if (focusedPostId) return p.id === focusedPostId;
        const matchesMood =
          moodFilter === "ALL" || p.moodTags.includes(moodFilter);
        if (!matchesMood) return false;
        if (tagSearchInput.trim()) {
          const tq = tagSearchInput.trim().toLowerCase().replace(/^#/, "");
          const hasTag = p.moodTags.some((t) =>
            t.toLowerCase().replace(/^#/, "").includes(tq)
          );
          if (!hasTag) return false;
        }
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          p.content.toLowerCase().includes(q) ||
          (p.title && p.title.toLowerCase().includes(q)) ||
          (p.bookTitle && p.bookTitle.toLowerCase().includes(q)) ||
          (p.attachedTrack?.title &&
            p.attachedTrack.title.toLowerCase().includes(q))
        );
      }),
    [
      scopedPosts,
      focusedPostId,
      moodFilter,
      tagSearchInput,
      searchQuery,
    ]
  );

  const sortedFeedPosts = React.useMemo(() => {
    const getPostTs = (p: (typeof filteredPosts)[number]) => {
      if (typeof p.createdAtMs === "number" && p.createdAtMs > 0) return p.createdAtMs;
      const num = Number(String(p.id || "").replace(/\D+/g, ""));
      return Number.isFinite(num) && num > 1000000000 ? num : 0;
    };
    let list = [...filteredPosts].sort((a, b) => getPostTs(b) - getPostTs(a));
    if (feedSort === "MUSIC") {
      list = list.filter((p) => Boolean(p.attachedTrack));
    } else if (feedSort === "POPULAR") {
      list = [...list].sort(
        (a, b) =>
          b.likes.length * 2 +
          b.comments.length +
          b.repostedBy.length -
          (a.likes.length * 2 + a.comments.length + a.repostedBy.length)
      );
    }
    return list;
  }, [filteredPosts, feedSort]);

  const savedPosts = React.useMemo(
    () => posts.filter((p) => savedPostIds.includes(p.id)),
    [posts, savedPostIds]
  );
  const isFixedViewportSection = activeSection === "CHAT";

  return (
    <div
      className={
        isFixedViewportSection
          ? `relative h-[100dvh] w-full overflow-hidden ${
              resolvedTheme === "light" ? "bg-[#e9e8e1]" : "bg-[#0F1115]"
            }`
          : `relative min-h-[100dvh] w-full overflow-x-hidden ${
              resolvedTheme === "light" ? "bg-[#e9e8e1]" : "bg-[#0F1115]"
            }`
      }
    >
      {/* Tam Ekran Akış Arka Plan Fotoğrafı (Ayarlardan özelleştirilebilir) */}
      {feedBackgroundUrl && (
        <div
          className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat transition-all duration-500"
          style={{ backgroundImage: `url(${feedBackgroundUrl})` }}
        />
      )}
      <div
        className="fixed inset-0 z-0 transition-opacity duration-300"
        style={{
          backgroundColor:
            resolvedTheme === "light"
              ? `rgba(243, 245, 249, ${feedBackgroundUrl ? feedBgDim / 100 : 1})`
              : `rgba(15, 17, 21, ${feedBackgroundUrl ? feedBgDim / 100 : 1})`,
          backdropFilter: feedBackgroundUrl ? "blur(3px)" : undefined,
        }}
      />

      {/* İçerik Katmanı */}
      <div
        className={
          isFixedViewportSection
            ? "relative z-10 flex flex-col h-[100dvh] w-full min-w-0 overflow-hidden"
            : "relative z-10 flex flex-col min-h-[100dvh] w-full min-w-0"
        }
      >
        {desktopHandoffLink && (
          <div className="fixed left-1/2 top-16 z-[110] flex w-[min(92vw,28rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-indigo-400/30 bg-[#151821]/95 p-3 text-xs text-white shadow-2xl backdrop-blur-md">
            <span>Giriş tamamlandı. Masaüstü uygulamasına geçebilirsin.</span>
            <button
              type="button"
              onClick={() => window.location.assign(desktopHandoffLink)}
              className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white transition hover:bg-indigo-500"
            >
              Uygulamayı Aç
            </button>
            <button
              type="button"
              onClick={() => setDesktopHandoffLink(null)}
              aria-label="Kapat"
              className="shrink-0 rounded-lg px-1.5 py-1 text-gray-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <HamburgerDrawer />
        {incomingMessageToasts.length > 0 && (
          <aside
            aria-label="Yeni mesajlar"
            className="fixed bottom-5 right-5 z-[240] flex w-[min(22rem,calc(100vw-2.5rem))] flex-col gap-2"
          >
            {incomingMessageToasts.map((toast) => (
              <div
                key={toast.id}
                role="status"
                className="flex items-start gap-3 rounded-2xl border border-indigo-300/20 bg-[#171b27]/95 p-3.5 text-white shadow-2xl shadow-black/40 backdrop-blur-xl"
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-200">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const timer = toastTimersRef.current.get(toast.id);
                    if (timer) clearTimeout(timer);
                    toastTimersRef.current.delete(toast.id);
                    setActiveConversationId(toast.conversationId);
                    setActiveSection("CHAT");
                    setIncomingMessageToasts((previous) =>
                      previous.filter((item) => item.id !== toast.id)
                    );
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-xs font-semibold">
                    {toast.sender}
                    <span className="ml-1.5 font-normal text-indigo-200/70">
                      · {toast.conversationLabel}
                    </span>
                  </span>
                  <span className="mt-1 block line-clamp-2 text-xs text-gray-300">
                    {toast.preview}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Bildirimi kapat"
                  onClick={() => {
                    const timer = toastTimersRef.current.get(toast.id);
                    if (timer) clearTimeout(timer);
                    toastTimersRef.current.delete(toast.id);
                    setIncomingMessageToasts((previous) =>
                      previous.filter((item) => item.id !== toast.id)
                    );
                  }}
                  className="shrink-0 rounded-lg px-1.5 py-1 text-gray-400 transition hover:bg-white/10 hover:text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </aside>
        )}
        <ServerBackupSync />
        <VoiceCallPanel />

        {activeSection === "FEED" && (
          <main className="mx-auto w-full min-w-0 max-w-3xl px-3 sm:px-4 pt-18 pb-28 space-y-5">
            {focusedPostId && (
              <div className="flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-3.5 py-2 text-xs text-indigo-200">
                <span>Paylaşılan gönderiye odaklanıldı</span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab(null)}
                  className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-500"
                >
                  Tüm Akışı Göster
                </button>
              </div>
            )}
            {/* Akış Sekmeleri: Genel | Arkadaşlar + Sıralama */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#151821]/90 p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab(null);
                  }}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                    feedScope === "GENEL"
                      ? "bg-indigo-600 text-white shadow"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  Genel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab("friends");
                  }}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                    feedScope === "FRIENDS"
                      ? "bg-indigo-600 text-white shadow"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  Arkadaşlar
                </button>
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#151821]/90 p-1 backdrop-blur-md">
                {(
                  [
                    { id: "NEWEST", label: "En Yeni" },
                    { id: "POPULAR", label: "Popüler" },
                    { id: "MUSIC", label: "Şarkılı" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFeedSort(tab.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                      feedSort === tab.id
                        ? "bg-emerald-500 text-black font-semibold shadow"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Arama Çubuğu */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Profil, nickname, düşünce, şarkı, kitap adı ara..."
                className="w-full rounded-xl border border-white/10 bg-[#151821]/80 pl-10 pr-9 py-2.5 text-xs text-white placeholder-gray-400 backdrop-blur-md focus:border-indigo-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Eşleşen Profiller (Arama Sonucu) */}
            {matchedProfiles.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-3.5 space-y-2 backdrop-blur-md">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                  Eşleşen Profiller ({matchedProfiles.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {matchedProfiles.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => openProfile(u.id)}
                      className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0F1115]/90 px-3 py-2 text-left transition hover:border-indigo-400"
                    >
                      {u.avatarUrl ? (
                        <AppImage
                          src={u.avatarUrl}
                          alt={u.nickname}
                          width={32}
                          height={32}
                          className="h-8 w-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600/30 text-[10px] font-bold text-indigo-200">
                          {u.nickname.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {u.nickname}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          @{u.username} · {u.currentMood}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Etiket Arama & Ruh Hali Filtresi */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={tagSearchInput}
                  onChange={(e) => setTagSearchInput(e.target.value)}
                  placeholder="#etiket yazıp filtrele..."
                  className="w-full max-w-[14rem] sm:w-56 rounded-full border border-white/10 bg-[#151821]/85 px-3.5 py-1.5 text-xs text-white placeholder-gray-400 backdrop-blur-md focus:border-indigo-500 focus:outline-none"
                />
                {tagSearchInput && (
                  <button
                    onClick={() => setTagSearchInput("")}
                    className="text-[11px] text-gray-400 hover:text-white"
                  >
                    Temizle
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setMoodFilter("ALL")}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    moodFilter === "ALL"
                      ? "bg-indigo-600 text-white"
                      : "border border-white/10 bg-[#151821]/80 text-gray-300 hover:bg-white/10"
                  }`}
                >
                  Tümü
                </button>
                {allFeedTags
                  .filter((tag) =>
                    tagSearchInput.trim()
                      ? tag
                          .toLowerCase()
                          .replace(/^#/, "")
                          .includes(
                            tagSearchInput.trim().toLowerCase().replace(/^#/, "")
                          )
                      : true
                  )
                  .map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setMoodFilter(tag)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        moodFilter === tag
                          ? "bg-indigo-600 text-white"
                          : "border border-white/10 bg-[#151821]/80 text-gray-300 hover:bg-white/10"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
              </div>
            </div>

            {/* Tam Ekran Akış Kartları */}
            {sortedFeedPosts.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#151821]/80 p-8 text-center text-sm text-gray-400">
                Bu filtrede henüz paylaşım yok. İlk paylaşımı sen yap!
              </div>
            ) : (
              sortedFeedPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))
            )}
          </main>
        )}

        {activeSection === "DISCOVER" && <DiscoverView mode="DISCOVER" />}
        {activeSection === "FRIENDS" && <DiscoverView mode="FRIENDS" />}
        {activeSection === "PLAYLISTS" && <PlaylistsView />}
        {activeSection === "CHAT" && <ChatAndRoomView />}
        {activeSection === "COMMUNITIES" && <CommunitiesView />}
        {activeSection === "QUESTS" && <QuestsView />}
        {activeSection === "PROFILE" && <ProfileView />}
        {activeSection === "JOURNAL" && (
          <PrivateNotesView section="JOURNAL" />
        )}
        {activeSection === "THOUGHTS" && (
          <PrivateNotesView section="THOUGHTS" />
        )}
        {activeSection === "READING_LIST" && (
          <div className="mx-auto max-w-3xl px-4 pt-18 pb-28 space-y-5">
            <h1 className="text-2xl font-bold text-white">Okuma Defterim</h1>
            {savedPosts.length === 0 ? (
              <p className="text-xs text-gray-400">
                Kaydettiğin veya altını çizdiğin yazılar burada birikir.
              </p>
            ) : (
              savedPosts.map((p) => <PostCard key={p.id} post={p} />)
            )}
          </div>
        )}
        {activeSection === "SETTINGS" && <SettingsView />}
        {activeSection === "NOTIFICATIONS" && <NotificationsView />}
        {activeSection === "ADMIN" && <AdminPanelView />}
      </div>

      {showStartupScreen && (
        <div
          aria-label="Versetone açılıyor"
          aria-live="polite"
          className={`fixed inset-0 z-[300] flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#090b10] text-white transition-all duration-[420ms] ${
            startupLeaving ? "scale-[1.015] opacity-0" : "scale-100 opacity-100"
          }`}
        >
          <div className="startup-grid absolute inset-0 opacity-40" />
          <div className="startup-aurora startup-aurora-indigo absolute -left-[18%] top-[8%] h-[70vw] max-h-[42rem] w-[70vw] max-w-[42rem] rounded-full" />
          <div className="startup-aurora startup-aurora-emerald absolute -bottom-[24%] -right-[12%] h-[58vw] max-h-[36rem] w-[58vw] max-w-[36rem] rounded-full" />
          <div className="relative flex w-[min(88vw,28rem)] flex-col items-center text-center">
            <div className="startup-mark relative mb-8 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
              <div className="startup-ring absolute inset-0 rounded-[2.35rem]" />
              <div className="absolute inset-[7px] rounded-[1.95rem] border border-white/10 bg-[#10141c]/95 shadow-[0_20px_70px_rgba(45,75,180,0.32)]" />
              <div className="relative flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-[1.55rem] border border-white/10 bg-gradient-to-br from-[#3f46a8] via-[#1c2749] to-[#0d8b6d] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] sm:h-[86px] sm:w-[86px]">
                <Image
                  src="/icons/icon-512.png"
                  alt=""
                  width={78}
                  height={78}
                  priority
                  className="h-[82%] w-[82%] object-contain brightness-105"
                />
              </div>
              <span className="startup-online absolute bottom-2 right-1 h-3.5 w-3.5 rounded-full border-[3px] border-[#090b10] bg-emerald-300" />
            </div>
            <p className="startup-kicker text-[10px] font-semibold uppercase tracking-[0.48em] text-indigo-200/80">
              Satır arası
            </p>
            <h1 className="startup-title mt-3 text-[2.75rem] font-semibold leading-none tracking-[-0.055em] text-white sm:text-[3.35rem]">
              Verse<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-violet-300 to-emerald-300">tone</span>
            </h1>
            <div className="mt-5 flex h-6 items-center justify-center gap-2 text-sm text-slate-400">
              <span className="startup-eq flex h-4 items-end gap-[3px]" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span className="startup-status">
                {startupPhase === 0
                  ? "Sinyal kuruluyor"
                  : startupPhase === 1
                    ? "Ruh halin yükleniyor"
                    : "Versetone hazır"}
              </span>
            </div>
            <div
              className="mt-7 h-[3px] w-48 overflow-hidden rounded-full bg-white/[0.08]"
              aria-hidden="true"
            >
              <div className="startup-progress h-full w-1/2 rounded-full bg-gradient-to-r from-indigo-400 via-violet-300 to-emerald-300" />
            </div>
            <span className="sr-only">Uygulama yükleniyor</span>
          </div>
        </div>
      )}

      {/* Modallar, Mini Oynatıcı & Bildirim Toast */}
      <NicknameGateModal />
      <CreatePostModal />
      <ReportModal />
      <GlobalMiniPlayer />
      <ListeningRoomAudioHost />

      {currentBanInfo && !isAdmin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#090B10]/98 p-6 backdrop-blur-xl">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#151821] p-6 text-center space-y-4 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/20 text-rose-400">
              <Ban className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-white">
              {currentBanInfo.deviceBan
                ? "Bu Cihaz ve Hesap Yasaklandı"
                : "Hesabınız Yasaklandı"}
            </h2>
            <p className="text-xs text-gray-300 leading-relaxed">
              Sebep: <strong>{currentBanInfo.reason || "Kurallara aykırı davranış"}</strong>
            </p>
            <div className="rounded-xl border border-white/10 bg-[#0F1115] px-4 py-2.5 text-xs text-rose-300">
              {currentBanInfo.untilMs
                ? `Yasak Bitiş Tarihi: ${new Date(currentBanInfo.untilMs).toLocaleString("tr-TR")}`
                : "Süre: Kalıcı / Süresiz Yasak"}
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-indigo-500/40 bg-[#151821]/95 px-4 py-2.5 text-xs font-medium text-white shadow-2xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}

      {showScrollTop && activeSection !== "CHAT" && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Yukarı Çık"
          aria-label="Yukarı Çık"
          className="fixed bottom-5 right-5 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#151821]/90 text-white shadow-xl backdrop-blur-md transition hover:bg-indigo-600 active:scale-95"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
