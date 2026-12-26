"use client";

import React, { useState } from "react";
import { AppImage } from "./AppImage";
import {
  User,
  Image as ImageIcon,
  Music,
  Lock,
  Bookmark,
  Heart,
  Check,
  Upload,
  LifeBuoy,
  ShieldAlert,
  Play,
  Square,
  Sun,
  Moon,
  Monitor,
  Keyboard,
  Volume2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useTextHistory } from "@/hooks/useTextHistory";
import {
  extractYouTubeId,
  FONT_STYLE_OPTIONS,
  MOOD_TAGS,
  PRESET_BACKGROUNDS,
  SAMPLE_TRACK_CATALOG,
} from "@/lib/constants";
import { FontStyle, JournalLockType, TrackInfo } from "@/types/persona";
import { PostCard } from "./PostCard";
import { PatternLockGrid } from "./PatternLockGrid";
import { RealSongSearch } from "./RealSongSearch";
import { UserDisplayName } from "./UserDisplayName";

export function SettingsView() {
  const {
    currentUser,
    isGuest,
    updateCurrentUser,
    updateNickname,
    deleteOwnAccount,
    requestConfirm,
    feedBackgroundUrl,
    setFeedBackgroundUrl,
    feedBgDim,
    setFeedBgDim,
    journalLock,
    updateJournalLock,
    supportTickets,
    createSupportTicket,
    adminResetJournalLock,
    posts,
    savedPostIds,
    showToast,
    themeMode,
    setThemeMode,
    fontSize,
    setFontSize,
    showCloseFriendHighlights,
    setShowCloseFriendHighlights,
    hideOnlineStatus,
    setHideOnlineStatus,
    doNotDisturb,
    setDoNotDisturb,
    muteUiSounds,
    setMuteUiSounds,
    desktopNotificationsEnabled,
    toggleDesktopNotifications,
    mediaShortcuts,
    setMediaShortcuts,
    activeSubTab,
    setActiveSubTab,
  } = useApp();
  const isDesktopApp =
    typeof window !== "undefined" && window.versetoneDesktop?.isDesktopApp;

  const [recordingShortcut, setRecordingShortcut] = useState<
    "playPause" | "nextTrack" | "prevTrack" | "toggleMute" | "toggleDeafen" | null
  >(null);

  const [tab, setTab] = useState<
    | "PROFILE"
    | "APPEARANCE"
    | "MUSIC"
    | "SHORTCUTS"
    | "ACCOUNT"
    | "JOURNAL"
    | "PRIVACY"
    | "SOUND"
    | "SUPPORT"
    | "SAVED"
    | "LIKED"
  >("PROFILE");

  React.useEffect(() => {
    const slugMap: Record<string, typeof tab> = {
      profile: "PROFILE",
      background: "APPEARANCE",
      appearance: "APPEARANCE",
      music: "MUSIC",
      shortcuts: "SHORTCUTS",
      security: "JOURNAL",
      account: "ACCOUNT",
      journal: "JOURNAL",
      privacy: "PRIVACY",
      sound: "SOUND",
      support: "SUPPORT",
      saved: "SAVED",
      liked: "LIKED",
    };
    const mapped = activeSubTab ? slugMap[activeSubTab] : undefined;
    setTab(mapped || "PROFILE");
  }, [activeSubTab]);

  // Profile form state
  const [nickname, setNickname] = useState(currentUser.nickname);
  const [nicknameStyle, setNicknameStyle] = useState(
    currentUser.nicknameStyle || "NORMAL"
  );
  const [nicknameColor, setNicknameColor] = useState(
    currentUser.nicknameColor || "#f3f4f6"
  );
  const [showBadges, setShowBadges] = useState(
    currentUser.showBadges !== false
  );
  const {
    value: bio,
    setValue: setBio,
    handleKeyDown: handleBioKeyDown,
  } = useTextHistory(currentUser.bio);
  const [mood, setMood] = useState(currentUser.currentMood);
  const {
    value: quoteText,
    setValue: setQuoteText,
    handleKeyDown: handleQuoteKeyDown,
  } = useTextHistory(currentUser.featuredQuote?.quoteText || "");
  const [bookTitle, setBookTitle] = useState(
    currentUser.featuredQuote?.bookTitle || ""
  );
  const [bookAuthor, setBookAuthor] = useState(
    currentUser.featuredQuote?.authorName || ""
  );
  const [quoteFont, setQuoteFont] = useState<FontStyle>(
    currentUser.featuredQuote?.fontStyle || "SERIF"
  );

  // Music form state
  const [pinnedTitle, setPinnedTitle] = useState(
    currentUser.pinnedTrack?.title || ""
  );
  const [pinnedUrl, setPinnedUrl] = useState(
    currentUser.pinnedTrack?.url || ""
  );
  const [pinnedPreviewUrl, setPinnedPreviewUrl] = useState(
    currentUser.pinnedTrack?.previewUrl || ""
  );
  const [pinnedArtworkUrl, setPinnedArtworkUrl] = useState(
    currentUser.pinnedTrack?.artworkUrl || ""
  );
  const [pinnedArtist, setPinnedArtist] = useState(
    currentUser.pinnedTrack?.artist || ""
  );
  const [pinnedNote, setPinnedNote] = useState(
    currentUser.pinnedTrack?.personalNote || ""
  );
  const [pinnedMood, setPinnedMood] = useState<TrackInfo["synthMood"]>(
    currentUser.pinnedTrack?.synthMood || "night"
  );

  const [profAudioTitle, setProfAudioTitle] = useState(
    currentUser.profileAudio?.title || ""
  );
  const [profAudioUrl, setProfAudioUrl] = useState(
    currentUser.profileAudio?.url || ""
  );
  const [profAudioPreviewUrl, setProfAudioPreviewUrl] = useState(
    currentUser.profileAudio?.previewUrl || ""
  );
  const [profAudioArtworkUrl, setProfAudioArtworkUrl] = useState(
    currentUser.profileAudio?.artworkUrl || ""
  );
  const [profAudioArtist, setProfAudioArtist] = useState(
    currentUser.profileAudio?.artist || ""
  );
  const [profAudioMood, setProfAudioMood] = useState<TrackInfo["synthMood"]>(
    currentUser.profileAudio?.synthMood || "night"
  );
  const [startSecInput, setStartSecInput] = useState(
    String(currentUser.profileAudio?.startSec ?? 10)
  );
  const [endSecInput, setEndSecInput] = useState(
    String(currentUser.profileAudio?.endSec ?? 40)
  );
  const startSec = Number(startSecInput || 0);
  const endSec = Number(endSecInput || 0);

  const [recentBackgrounds, setRecentBackgrounds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("satir_arasi_recent_bgs_v1");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string" && x) : [];
    } catch {
      return [];
    }
  });

  const persistRecentBgs = (list: string[]) => {
    let candidate = [...list];
    while (candidate.length > 0) {
      try {
        localStorage.setItem("satir_arasi_recent_bgs_v1", JSON.stringify(candidate));
        return candidate;
      } catch {
        candidate = candidate.slice(0, candidate.length - 1);
      }
    }
    return [];
  };

  const saveRecentBackground = (url: string) => {
    if (!url) return;
    setRecentBackgrounds((prev) => {
      const next = [url, ...prev.filter((u) => u !== url)].slice(0, 8);
      return persistRecentBgs(next);
    });
  };

  const removeRecentBackground = (url: string) => {
    setRecentBackgrounds((prev) => {
      const next = prev.filter((u) => u !== url);
      try {
        localStorage.setItem("satir_arasi_recent_bgs_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    if (feedBackgroundUrl === url) {
      setFeedBackgroundUrl("");
    }
    showToast("Arka plan son kullanılanlardan kaldırıldı.");
  };

  // Security PIN + Pattern state
  const [oldPin, setOldPin] = useState("");
  const [oldPattern, setOldPattern] = useState<number[]>([]);
  const [nextLockType, setNextLockType] = useState<JournalLockType>(
    journalLock.type
  );
  const [newPin, setNewPin] = useState("");
  const [newPattern, setNewPattern] = useState<number[]>([]);
  const [secError, setSecError] = useState<string | null>(null);
  const [ticketReason, setTicketReason] = useState("");
  const [isPreviewingAudio, setIsPreviewingAudio] = useState(false);
  const [incomingRingUrl, setIncomingRingUrl] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("satir_arasi_incoming_ring_url_v1") || ""
      : ""
  );
  const [showLockChangeForm, setShowLockChangeForm] = useState(false);
  const [currentAccountPassword, setCurrentAccountPassword] = useState("");
  const [newAccountPassword, setNewAccountPassword] = useState("");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [showTwoFactorDialog, setShowTwoFactorDialog] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [showPasswordResetDialog, setShowPasswordResetDialog] = useState(false);
  const [passwordResetEmail, setPasswordResetEmail] = useState("");
  const [passwordResetCode, setPasswordResetCode] = useState("");
  const [passwordResetNewPassword, setPasswordResetNewPassword] = useState("");
  const [passwordResetError, setPasswordResetError] = useState<string | null>(null);

  React.useEffect(() => {
    if (isGuest) return;
    void fetch("/api/auth/two-factor")
      .then((response) => response.json())
      .then((result) => {
        if (result.ok) setTwoFactorEnabled(Boolean(result.enabled));
      })
      .catch(() => {});
  }, [isGuest]);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoad: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const rawUrl = reader.result;
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1440;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        try {
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            onLoad(canvas.toDataURL("image/jpeg", 0.78));
            return;
          }
        } catch {
          // fallback to raw
        }
        onLoad(rawUrl);
      };
      img.onerror = () => onLoad(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNickname = nickname.trim() || currentUser.nickname;
    if (cleanNickname !== currentUser.nickname) {
      const result = await updateNickname(cleanNickname);
      if (!result.ok) {
        showToast(result.error || "Nickname güncellenemedi.");
        return;
      }
    }
    updateCurrentUser({
      bio: bio.trim(),
      currentMood: mood,
      nicknameStyle,
      nicknameColor,
      showBadges,
      featuredQuote: quoteText.trim()
        ? {
            id: "q_me",
            quoteText: quoteText.trim(),
            bookTitle: bookTitle.trim() || "Kitaptan",
            authorName: bookAuthor.trim() || undefined,
            fontStyle: quoteFont,
          }
        : undefined,
    });
    showToast("Profil bilgilerin güncellendi!");
  };

  const saveMusicSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const safeStart = Math.max(0, startSec);
    const safeEnd = Math.min(safeStart + 30, Math.max(safeStart + 1, endSec));
    setStartSecInput(String(safeStart));
    setEndSecInput(String(safeEnd));

    updateCurrentUser({
      pinnedTrack:
        pinnedTitle.trim() || pinnedUrl.trim()
          ? {
              id: "t_me",
              title: pinnedTitle.trim() || "En Çok Dinlediğim",
              url: pinnedUrl.trim() || undefined,
              previewUrl: pinnedPreviewUrl || undefined,
              artworkUrl: pinnedArtworkUrl || undefined,
              artist: pinnedArtist.trim() || undefined,
              personalNote: pinnedNote.trim() || undefined,
              provider: pinnedPreviewUrl
                ? "ITUNES"
                : pinnedUrl.includes("spotify")
                ? "SPOTIFY"
                : pinnedUrl.includes("youtu")
                ? "YOUTUBE"
                : "AMBIENT",
              synthMood: pinnedMood,
            }
          : undefined,
      profileAudio:
        profAudioTitle.trim() || profAudioUrl.trim()
          ? {
              title: profAudioTitle.trim() || "Profil Müziğim",
              url: profAudioUrl.trim() || undefined,
              previewUrl: profAudioPreviewUrl || undefined,
              artworkUrl: profAudioArtworkUrl || undefined,
              artist: profAudioArtist.trim() || undefined,
              provider: profAudioPreviewUrl
                ? "ITUNES"
                : profAudioUrl.includes("spotify")
                ? "SPOTIFY"
                : profAudioUrl.includes("youtu")
                ? "YOUTUBE"
                : "AMBIENT",
              startSec: safeStart,
              endSec: safeEnd,
              synthMood: profAudioMood,
            }
          : undefined,
    });
    showToast(
      `Müzik ayarların kaydedildi (Profil kesiti: ${safeEnd - safeStart} sn).`
    );
  };

  const handleSaveSecurity = (e: React.FormEvent) => {
    e.preventDefault();
    setSecError(null);
    const res = updateJournalLock(
      {
        type: nextLockType,
        pin:
          nextLockType === "PIN" || nextLockType === "BOTH"
            ? newPin.trim()
            : undefined,
        pattern:
          nextLockType === "PATTERN" || nextLockType === "BOTH"
            ? newPattern
            : undefined,
      },
      oldPin,
      oldPattern
    );
    if (!res.ok) {
      setSecError(res.error || "Güvenlik ayarı güncellenemedi.");
    } else {
      setOldPin("");
      setOldPattern([]);
      setNewPin("");
      setNewPattern([]);
    }
  };

  const savedPosts = posts.filter((p) => savedPostIds.includes(p.id));
  const likedPosts = posts.filter((p) => p.likes.includes(currentUser.id));
  const tabs = [
    { id: "PROFILE", label: "Profil & Alıntı", icon: <User className="h-3.5 w-3.5" /> },
    { id: "APPEARANCE", label: "Akış Arka Planı", icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: "MUSIC", label: "Müzik & 30sn", icon: <Music className="h-3.5 w-3.5" /> },
    { id: "SHORTCUTS", label: "Tuş Kombinasyonları", icon: <Keyboard className="h-3.5 w-3.5" /> },
    { id: "ACCOUNT", label: "Hesap Güvenliği", icon: <ShieldAlert className="h-3.5 w-3.5" /> },
    { id: "JOURNAL", label: "Günlük Kilidi", icon: <Lock className="h-3.5 w-3.5" /> },
    { id: "PRIVACY", label: "Gizlilik", icon: <ShieldAlert className="h-3.5 w-3.5" /> },
    { id: "SOUND", label: "Ses & Bildirim", icon: <Volume2 className="h-3.5 w-3.5" /> },
    { id: "SUPPORT", label: "Destek", icon: <LifeBuoy className="h-3.5 w-3.5" /> },
    { id: "SAVED", label: `Kaydettiklerim (${savedPosts.length})`, icon: <Bookmark className="h-3.5 w-3.5" /> },
    { id: "LIKED", label: `Beğendiklerim (${likedPosts.length})`, icon: <Heart className="h-3.5 w-3.5" /> },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-18 pb-28 space-y-6">
      <h1 className="text-2xl font-bold text-white">Ayarlar & Arşivim</h1>

      {/* Sekmeler */}
      <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-2 pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              const slugMap: Record<typeof t.id, string> = {
                PROFILE: "profile",
                APPEARANCE: "background",
                MUSIC: "music",
                SHORTCUTS: "shortcuts",
                ACCOUNT: "account",
                JOURNAL: "journal",
                PRIVACY: "privacy",
                SOUND: "sound",
                SUPPORT: "support",
                SAVED: "saved",
                LIKED: "liked",
              };
              setActiveSubTab(slugMap[t.id]);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
              tab === t.id
                ? "bg-indigo-600 text-white"
                : "border border-white/10 bg-[#151821] text-gray-300 hover:bg-white/10"
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 1. Profil & Alıntı */}
      {tab === "PROFILE" && (
        <form
          onSubmit={saveProfile}
          className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-5"
        >
          <div className="flex items-center gap-4">
            {currentUser.avatarUrl ? (
              <AppImage
                src={currentUser.avatarUrl}
                alt="Avatar"
                width={64}
                height={64}
                className="h-16 w-16 rounded-2xl object-cover border border-white/20"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600/30 text-lg font-bold text-indigo-200">
                {currentUser.nickname.slice(0, 2).toUpperCase()}
              </div>
            )}
            <label className="cursor-pointer flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10">
              <Upload className="h-4 w-4" />
              <span>Profil Fotoğrafı Yükle</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFileUpload(e, (url) => {
                    updateCurrentUser({ avatarUrl: url });
                    showToast("Profil fotoğrafın güncellendi!");
                  })
                }
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Görünecek Nickname
              </label>
              <input
                type="text"
                value={nickname}
                maxLength={20}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Ruh Halin
              </label>
              <input
                type="text"
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                placeholder="Ruh halini yaz... (örn: #gece-yarısı veya kendi hissin)"
                className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0F1115] p-4">
            <div className="mb-3 text-xs font-semibold text-indigo-200">
              İsim görünümü ve etiketler
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["NORMAL", "Normal"],
                  ["ITALIC", "İtalik"],
                  ["SERIF", "Serif"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setNicknameStyle(value)}
                  className={`rounded-lg px-3 py-1.5 text-xs ${
                    nicknameStyle === value
                      ? "bg-indigo-500 text-white"
                      : "bg-white/5 text-gray-300"
                  }`}
                >
                  {label}
                </button>
              ))}
              <input
                aria-label="Nickname rengi"
                type="color"
                value={nicknameColor}
                onChange={(event) => setNicknameColor(event.target.value)}
                className="h-8 w-10 cursor-pointer rounded-md border border-white/15 bg-transparent p-0.5"
              />
              <span className="text-xs text-gray-400">Önizleme:</span>
              <UserDisplayName
                user={{
                  nickname: nickname.trim() || currentUser.nickname,
                  nicknameStyle,
                  nicknameColor,
                  showBadges,
                }}
                level={10}
                className="text-sm font-semibold"
              />
            </div>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-gray-300">
              <input
                type="checkbox"
                checked={showBadges}
                onChange={(event) => setShowBadges(event.target.checked)}
                className="accent-indigo-500"
              />
              Seviye ve ödül etiketlerimi profilimde ve paylaşımlarımda göster
            </label>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Biyografi</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              onKeyDown={handleBioKeyDown}
              placeholder="Kendinden veya hislerinden kısaca bahset..."
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none"
            />
          </div>

          <div className="border-t border-white/10 pt-4 space-y-3">
            <div className="text-xs font-semibold text-indigo-300">
              Profildeki Kitap Cümlesi & Yazı Stili
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FONT_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuoteFont(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] ${
                    quoteFont === opt.id
                      ? "bg-indigo-600 text-white"
                      : "bg-white/5 text-gray-400"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              onKeyDown={handleQuoteKeyDown}
              placeholder="Kitaptan sevdiğin cümle..."
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="Kitap Adı"
                className="rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2 text-xs text-white focus:outline-none"
              />
              <input
                type="text"
                value={bookAuthor}
                onChange={(e) => setBookAuthor(e.target.value)}
                placeholder="Yazar (opsiyonel)"
                className="rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Check className="h-4 w-4" />
            <span>Kaydet</span>
          </button>
        </form>
      )}

      {/* 2. Görünüm & Tema */}
      {tab === "APPEARANCE" && (
        <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-5">
          {/* Tema Seçimi (Açık / Koyu / Sistem) */}
          <div className="space-y-2 pb-4 border-b border-white/10">
            <h2 className="text-sm font-semibold text-white">Tema Tonu</h2>
            <p className="text-xs text-gray-400">
              Varsayılan olarak cihazının sistem temasını otomatik algılar.
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(
                [
                  { id: "SYSTEM", label: "Sistem", icon: <Monitor className="h-4 w-4" /> },
                  { id: "DARK", label: "Koyu", icon: <Moon className="h-4 w-4" /> },
                  { id: "LIGHT", label: "Açık", icon: <Sun className="h-4 w-4" /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                    themeMode === opt.id
                      ? "border-indigo-500 bg-indigo-500/20 text-white"
                      : "border-white/10 bg-[#0F1115] text-gray-300 hover:bg-white/5"
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Yazı boyutu</h2>
              <p className="mt-0.5 text-xs text-gray-400">
                Arayüzdeki metinleri tercihine göre küçült veya büyüt.
              </p>
            </div>
            <select
              aria-label="Yazı boyutu"
              value={fontSize}
              onChange={(event) =>
                setFontSize(event.target.value as "small" | "normal" | "large")
              }
              className="rounded-xl border border-white/10 bg-[#0F1115] px-3 py-2 text-xs text-white"
            >
              <option value="small">Küçük</option>
              <option value="normal">Normal</option>
              <option value="large">Büyük</option>
            </select>
          </div>

          {/* Yakın Arkadaşların Altını Çizdiklerini Göster/Gizle */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Yakın Arkadaşların Altını Çizdiklerini Göster
              </h2>
              <p className="mt-0.5 text-xs text-gray-400">
                Kapatırsan paylaşımlarda yalnızca kendi altını çizdiğin yerleri görürsün.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !showCloseFriendHighlights;
                setShowCloseFriendHighlights(next);
                showToast(
                  next
                    ? "Yakın arkadaş vurguları açıldı."
                    : "Yakın arkadaş vurguları gizlendi."
                );
              }}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                showCloseFriendHighlights
                  ? "bg-emerald-500 text-black hover:bg-emerald-400"
                  : "bg-white/10 text-gray-300 hover:bg-white/20"
              }`}
            >
              {showCloseFriendHighlights ? "Açık" : "Kapalı"}
            </button>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-white">
              Akış Sayfası Arka Plan Fotoğrafı
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              Tam ekran akışın arkasına kendi fotoğrafını yükleyebilir veya
              hazır atmosferlerden birini seçebilirsin.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500">
            <Upload className="h-4 w-4" />
            <span>Bilgisayardan / Telefondan Fotoğraf Seç</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleFileUpload(e, (url) => {
                  setFeedBackgroundUrl(url);
                  saveRecentBackground(url);
                  showToast("Akış arka planı güncellendi!");
                })
              }
            />
          </label>

          {recentBackgrounds.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-300">
                Son Eklediğim Arka Planlar
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {recentBackgrounds.map((url, idx) => (
                  <div
                    key={`${idx}_${url.slice(0, 24)}`}
                    className={`relative group rounded-xl border p-1.5 text-left transition ${
                      feedBackgroundUrl === url
                        ? "border-indigo-500 bg-indigo-500/20"
                        : "border-white/10 bg-[#0F1115] hover:border-white/25"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setFeedBackgroundUrl(url);
                        showToast("Önceki arka plan uygulandı!");
                      }}
                      className="w-full text-left"
                    >
                      <div
                        className="h-14 w-full rounded-lg bg-cover bg-center bg-[#0F1115]"
                        style={{ backgroundImage: `url(${url})` }}
                      />
                      <div className="mt-1 truncate text-[10px] text-gray-400">
                        Fotoğraf #{idx + 1}
                      </div>
                    </button>
                    <button
                      type="button"
                      title="Son kullanılanlardan kaldır"
                      onClick={() => removeRecentBackground(url)}
                      className="absolute top-1 right-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-500 transition"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PRESET_BACKGROUNDS.map((bg) => (
              <button
                key={bg.id}
                onClick={() => {
                  setFeedBackgroundUrl(bg.url);
                  showToast(`Arka plan: ${bg.label}`);
                }}
                className={`rounded-xl border p-2 text-left transition ${
                  feedBackgroundUrl === bg.url
                    ? "border-indigo-500 bg-indigo-500/20"
                    : "border-white/10 bg-[#0F1115]"
                }`}
              >
                <div
                  className="h-16 w-full rounded-lg bg-cover bg-center bg-[#0F1115]"
                  style={
                    bg.url ? { backgroundImage: `url(${bg.url})` } : undefined
                  }
                />
                <div className="mt-1.5 truncate text-[11px] text-gray-200">
                  {bg.label}
                </div>
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-2">
              Yazı Okunabilirliği İçin Karartma: %{feedBgDim}
            </label>
            <input
              type="range"
              min={30}
              max={95}
              value={feedBgDim}
              onChange={(e) => setFeedBgDim(Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      )}

      {/* 3. Müzik & Max 30 sn Profil Müziği (Katalog + Özel Giriş) */}
      {tab === "MUSIC" && (
        <form
          onSubmit={saveMusicSettings}
          className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-6"
        >
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-emerald-300">
              Profil Müziği (Profile Tıklanınca Otomatik Çalar · Maks 30 sn)
            </h2>
            <RealSongSearch
              onSelect={(t) => {
                setProfAudioTitle(t.title);
                setProfAudioArtist(t.artist || "");
                setProfAudioUrl(t.url || "");
                setProfAudioPreviewUrl(t.previewUrl || "");
                setProfAudioArtworkUrl(t.artworkUrl || "");
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={profAudioTitle}
                onChange={(e) => setProfAudioTitle(e.target.value)}
                placeholder="Şarkı adı..."
                className="rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white focus:outline-none"
              />
              <input
                type="text"
                value={profAudioArtist}
                onChange={(e) => setProfAudioArtist(e.target.value)}
                placeholder="Sanatçı (isteğe bağlı)"
                className="rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white focus:outline-none"
              />
            </div>
            <input
              type="url"
              value={profAudioUrl}
              onChange={(e) => setProfAudioUrl(e.target.value)}
              placeholder="Gerçek YouTube veya Spotify şarkı linki (isteğe bağlı)..."
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  Başlangıç (sn)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={startSecInput}
                  onChange={(e) =>
                    setStartSecInput(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="0"
                  className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  Bitiş (sn) — Fark maks. 30 sn
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={endSecInput}
                  onChange={(e) =>
                    setEndSecInput(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="30"
                  className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-gray-400">
                Seçili süre: {Math.min(30, Math.max(1, endSec - startSec))} saniye
                (sistem maksimum 30 sn sınırını korur).
              </p>
              {(profAudioPreviewUrl || extractYouTubeId(profAudioUrl)) && (
                <button
                  type="button"
                  onClick={() => setIsPreviewingAudio((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    isPreviewingAudio
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30"
                      : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30"
                  }`}
                >
                  {isPreviewingAudio ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      <span>Önizlemeyi Durdur</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 fill-current" />
                      <span>Seçili Aralığı Dinle</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {isPreviewingAudio && (() => {
              const safeStart = Math.max(0, startSec);
              const safeEnd = Math.min(safeStart + 30, Math.max(safeStart + 1, endSec));
              const ytPreviewId = extractYouTubeId(profAudioUrl);
              if (ytPreviewId) {
                return (
                  <div className="h-0 w-0 overflow-hidden opacity-0 pointer-events-none">
                    <iframe
                      key={`${ytPreviewId}_${safeStart}_${safeEnd}`}
                      src={`https://www.youtube.com/embed/${ytPreviewId}?autoplay=1&start=${safeStart}&end=${safeEnd}`}
                      title="Profil Müziği Önizleme"
                      allow="autoplay; encrypted-media"
                      className="h-1 w-1"
                    />
                  </div>
                );
              }
              if (profAudioPreviewUrl) {
                return (
                  <audio
                    src={profAudioPreviewUrl}
                    autoPlay
                    onEnded={() => setIsPreviewingAudio(false)}
                    className="hidden"
                  />
                );
              }
              return null;
            })()}
          </div>

          <div className="border-t border-white/10 pt-4 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              &ldquo;Bu Aralar En Çok Dinlediğim Şarkı&rdquo; Eklentisi
            </h2>
            <RealSongSearch
              onSelect={(t) => {
                setPinnedTitle(t.title);
                setPinnedArtist(t.artist || "");
                setPinnedUrl(t.url || "");
                setPinnedPreviewUrl(t.previewUrl || "");
                setPinnedArtworkUrl(t.artworkUrl || "");
              }}
            />
            <input
              type="text"
              value={pinnedTitle}
              onChange={(e) => setPinnedTitle(e.target.value)}
              placeholder="Şarkı adı..."
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white focus:outline-none"
            />
            <input
              type="url"
              value={pinnedUrl}
              onChange={(e) => setPinnedUrl(e.target.value)}
              placeholder="Gerçek YouTube veya Spotify şarkı linki (isteğe bağlı)..."
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2.5 text-xs text-white focus:outline-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={pinnedArtist}
                onChange={(e) => setPinnedArtist(e.target.value)}
                placeholder="Sanatçı (zorunlu değil)"
                className="rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2 text-xs text-white focus:outline-none"
              />
              <input
                type="text"
                value={pinnedNote}
                onChange={(e) => setPinnedNote(e.target.value)}
                placeholder="Şarkıya not ekle (zorunlu değil)"
                className="rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-black hover:bg-emerald-400"
          >
            Müzik Ayarlarını Kaydet
          </button>
        </form>
      )}

      {/* 4. Tuş Kombinasyonları */}
      {tab === "SHORTCUTS" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Gelen Arama Sesi</h2>
                <p className="mt-1 text-[11px] text-gray-400">
                  Birisi seni aradığında çalacak özel sesini yükleyebilirsin.
                </p>
              </div>
              {incomingRingUrl && (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("satir_arasi_incoming_ring_url_v1");
                    setIncomingRingUrl("");
                    showToast("Arama sesi varsayılana sıfırlandı.");
                  }}
                  className="rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/10"
                >
                  Varsayılana Sıfırla
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500">
                <Upload className="h-3.5 w-3.5" />
                <span>Arama Sesi Yükle</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 3 * 1024 * 1024) {
                      showToast("Arama sesi en fazla 3 MB olabilir.");
                      e.target.value = "";
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result !== "string") return;
                      localStorage.setItem("satir_arasi_incoming_ring_url_v1", reader.result);
                      setIncomingRingUrl(reader.result);
                      showToast("Özel arama sesi kaydedildi!");
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {incomingRingUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const audio = new Audio(incomingRingUrl);
                    audio.play().catch(() => showToast("Arama sesi oynatılamadı."));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs text-gray-200 hover:bg-white/10"
                >
                  <Play className="h-3.5 w-3.5" /> Önizle
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                Tuş Kombinasyonları (Sesli &amp; Medya)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMediaShortcuts({
                    playPause: "Alt+P",
                    nextTrack: "Alt+N",
                    prevTrack: "Alt+B",
                    toggleMute: "Ctrl+Shift+M",
                    toggleDeafen: "Ctrl+Shift+D",
                  });
                  setRecordingShortcut(null);
                  showToast("Tüm kısayollar varsayılana sıfırlandı.");
                }}
                className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-gray-300 hover:bg-white/10"
              >
                Varsayılana Sıfırla
              </button>
            </div>
            <p className="text-[11px] text-gray-400">
              Uygulamada bu kısayollar başka bir pencereye geçince de çalışır. En az bir değiştirici tuş (Ctrl, Alt, Shift veya Meta) kullan. Web sitesinde tarayıcı güvenlik kısıtlamaları nedeniyle özel kısayollar yalnızca site açıkken kullanılabilir; başka uygulamalarda yalnızca klavyedeki donanımsal{" "}
              <strong className="text-gray-200">Medya Tuşları (⏯ ⏭ ⏮)</strong> çalışır; özel tuş kombinasyonları sekme odağındayken çalışır.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                [
                  { key: "toggleMute", label: "Mikrofon Sustur / Aç" },
                  { key: "toggleDeafen", label: "Sağırlaştır / Kapat" },
                  { key: "playPause", label: "Müzik Oynat / Duraklat" },
                  { key: "prevTrack", label: "Önceki Şarkı" },
                  { key: "nextTrack", label: "Sonraki Şarkı" },
                ] as const
              ).map((item) => {
                const isRec = recordingShortcut === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setRecordingShortcut(isRec ? null : item.key)}
                    onKeyDown={(e) => {
                      if (!isRec) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) {
                        return;
                      }
                      if (
                        !e.ctrlKey &&
                        !e.altKey &&
                        !e.shiftKey &&
                        !e.metaKey
                      ) {
                        showToast("Global kısayol için en az bir değiştirici tuş kullan.");
                        return;
                      }
                      const parts: string[] = [];
                      if (e.ctrlKey) parts.push("Ctrl");
                      if (e.altKey) parts.push("Alt");
                      if (e.shiftKey) parts.push("Shift");
                      if (e.metaKey) parts.push("Meta");
                      const keyLabel =
                        e.code === "Space"
                          ? "Space"
                          : e.key.length === 1
                          ? e.key.toUpperCase()
                          : e.key;
                      parts.push(keyLabel);
                      const combo = parts.join("+");
                      setMediaShortcuts({
                        ...mediaShortcuts,
                        [item.key]: combo,
                      });
                      setRecordingShortcut(null);
                      showToast(`${item.label} kısayolu "${combo}" olarak kaydedildi.`);
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                      isRec
                        ? "border-emerald-400 bg-emerald-500/15 text-emerald-200"
                        : "border-white/10 bg-[#0F1115] text-white hover:border-indigo-500/50"
                    }`}
                  >
                    <div className="text-[10px] text-gray-400">{item.label}</div>
                    <div className="mt-0.5 text-xs font-semibold">
                      {isRec ? "Tuşlara bas..." : mediaShortcuts[item.key]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Hesap, günlük kilidi, gizlilik ve destek tercihleri */}
      {(tab === "ACCOUNT" ||
        tab === "JOURNAL" ||
        tab === "PRIVACY" ||
        tab === "SOUND" ||
        tab === "SUPPORT") && (
        <div className="space-y-6">
          {tab === "ACCOUNT" && !isGuest && (
            <>
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  setSecError(null);
                  try {
                    const response = await fetch("/api/auth/change-password", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        currentPassword: currentAccountPassword,
                        newPassword: newAccountPassword,
                      }),
                    });
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error || "Şifre değiştirilemedi.");
                    setCurrentAccountPassword("");
                    setNewAccountPassword("");
                    showToast("Hesap şifren değiştirildi.");
                  } catch (reason) {
                    setSecError(reason instanceof Error ? reason.message : "Şifre değiştirilemedi.");
                  }
                }}
                className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-4"
              >
                <div>
                  <h2 className="text-sm font-semibold text-white">Hesap Şifresi</h2>
                  <p className="mt-1 text-xs text-gray-400">
                    Site ve masaüstü uygulamasına giriş için kullanılan şifreyi değiştir.
                  </p>
                </div>
                <input
                  type="password"
                  value={currentAccountPassword}
                  onChange={(event) => setCurrentAccountPassword(event.target.value)}
                  placeholder="Mevcut hesap şifresi"
                  className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="password"
                  value={newAccountPassword}
                  onChange={(event) => setNewAccountPassword(event.target.value)}
                  placeholder="Yeni güçlü şifre"
                  className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-4 py-2.5 text-sm text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Şifremi Değiştir
                </button>
              </form>

              <button
                type="button"
                onClick={async () => {
                  const email = currentUser.email?.trim().toLowerCase();
                  if (!email) {
                    showToast("Hesabın e-posta adresi bulunamadı.");
                    return;
                  }
                  try {
                    const request = await fetch("/api/auth/forgot-password", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ email }),
                    });
                    const requested = await request.json();
                    if (!request.ok) throw new Error(requested.error || "E-posta gönderilemedi.");
                    setPasswordResetEmail(email);
                    setPasswordResetCode("");
                    setPasswordResetNewPassword("");
                    setPasswordResetError(null);
                    setShowPasswordResetDialog(true);
                  } catch (error) {
                    showToast(error instanceof Error ? error.message : "Şifre sıfırlanamadı.");
                  }
                }}
                className="rounded-xl border border-white/10 bg-[#151821]/90 px-4 py-2.5 text-xs font-semibold text-indigo-200 hover:bg-white/5"
              >
                Şifremi e-posta ile sıfırla
              </button>

              <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6">
                <label className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-white">İki Adımlı Doğrulama</div>
                    <div className="mt-1 text-xs text-gray-400">
                      Girişte e-posta adresine 6 haneli kod gönderilir.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={twoFactorEnabled}
                    onChange={async (event) => {
                      const enabled = event.target.checked;
                      try {
                        const request = async (code?: string) =>
                          fetch("/api/auth/two-factor", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ enabled, code }),
                          });
                        const response = await request();
                        const result = await response.json();
                        if (response.ok && result.verificationRequired) {
                          setTwoFactorCode("");
                          setTwoFactorError(null);
                          setShowTwoFactorDialog(true);
                          return;
                        }
                        if (response.ok) {
                          setTwoFactorEnabled(Boolean(result.enabled));
                          showToast(enabled ? "İki adımlı doğrulama açıldı." : "İki adımlı doğrulama kapatıldı.");
                        } else {
                          setTwoFactorEnabled(!enabled);
                          showToast(result.error || "Ayar değiştirilemedi.");
                        }
                      } catch (error) {
                        setTwoFactorEnabled(!enabled);
                        console.error("İki adımlı doğrulama ayarı değiştirilemedi.", error);
                        showToast("Ayar değiştirilemedi. Bağlantınızı kontrol edin.");
                      }
                    }}
                    className="h-5 w-5 accent-indigo-500"
                  />
                </label>
              </div>
            </>
          )}

          {tab === "ACCOUNT" && isGuest && (
            <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6">
              <h2 className="text-sm font-semibold text-white">Hesap Güvenliği</h2>
              <p className="mt-2 text-xs text-gray-400">
                Şifre, e-posta doğrulaması ve iki adımlı doğrulama ayarları için hesabına giriş yap.
              </p>
            </div>
          )}

          {tab === "PRIVACY" && (
            <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-4">
            <h2 className="text-sm font-semibold text-white">
              Gizlilik Tercihleri
            </h2>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-xs">
              <div>
                <div className="font-medium text-white">Durumum</div>
                <div className="text-[11px] text-gray-400">
                  Çevrimdışıyken etkinlik gönderilmez; Rahatsız Etme modunda bildirim sesi çalmaz.
                </div>
              </div>
              <select
                value={hideOnlineStatus ? "offline" : doNotDisturb ? "dnd" : "online"}
                onChange={(event) => {
                  const status = event.target.value;
                  setHideOnlineStatus(status === "offline");
                  setDoNotDisturb(status === "dnd");
                }}
                className="rounded-lg border border-white/10 bg-[#0F1115] px-3 py-2 text-xs text-white"
              >
                <option value="online">Çevrimiçi</option>
                <option value="dnd">Rahatsız Etme</option>
                <option value="offline">Çevrimdışı</option>
              </select>
            </label>
            </div>
          )}

          {tab === "SOUND" && (
            <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-4">
              <h2 className="text-sm font-semibold text-white">
                Ses & Bildirim Tercihleri
              </h2>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-xs cursor-pointer">
              <div>
                <div className="font-medium text-white">Arayüz & Bildirim Seslerini Sustur</div>
                <div className="text-[11px] text-gray-400">
                  Bildirim ve ek arayüz uyarı seslerini sessize alır.
                </div>
              </div>
              <input
                type="checkbox"
                checked={muteUiSounds}
                onChange={(e) => setMuteUiSounds(e.target.checked)}
                className="h-4 w-4 accent-indigo-500"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-xs cursor-pointer">
              <div>
                <div className="font-medium text-white">
                  Masaüstü / Tarayıcı Bildirimleri
                </div>
                <div className="text-[11px] text-gray-400">
                  {isDesktopApp
                    ? "Oyun oynarken de görünmesi için Windows masaüstü bildirimi gösterir."
                    : "Başka bir sekmedeyken yeni mesaj geldiğinde tarayıcı bildirimi gösterir."}
                </div>
              </div>
              <input
                type="checkbox"
                checked={desktopNotificationsEnabled}
                onChange={() => {
                  toggleDesktopNotifications();
                }}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            </div>
          )}

          {tab === "JOURNAL" && (
            <form
            onSubmit={handleSaveSecurity}
            className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-5"
          >
            <div>
              <h2 className="text-sm font-semibold text-white">
                Günlük & Düşüncelerim Güvenlik Kilidi
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Mevcut durum:{" "}
                <strong className="text-indigo-300">
                  {journalLock.type === "NONE"
                    ? "Kilitsiz"
                    : journalLock.type === "PIN"
                    ? "Şifre (PIN) Korumalı"
                    : journalLock.type === "PATTERN"
                    ? "Desen Korumalı"
                    : "Şifre + Desen Korumalı"}
                </strong>
              </p>
            </div>

            {/* Mevcut kilit varsa sadece "Şifreyi Değiştir / Kaldır" butonuna basınca doğrulama alanı açılır */}
            {journalLock.type !== "NONE" && !showLockChangeForm ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNextLockType("NONE");
                    setShowLockChangeForm(true);
                  }}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 transition"
                >
                  Şifreyi Kaldır
                </button>
                <button
                  type="button"
                  onClick={() => setShowLockChangeForm(true)}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-gray-200 hover:bg-white/10 transition"
                >
                  Kilidi Değiştir
                </button>
              </div>
            ) : (
              <>
                {journalLock.type !== "NONE" && (
                  <div className="space-y-3 border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-300">
                        Devam etmek için mevcut kilidini doğrula:
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowLockChangeForm(false)}
                        className="text-[11px] text-gray-400 hover:text-white"
                      >
                        Vazgeç
                      </button>
                    </div>
                    {(journalLock.type === "PIN" ||
                      journalLock.type === "BOTH") && (
                      <input
                        type="password"
                        value={oldPin}
                        onChange={(e) => setOldPin(e.target.value)}
                        placeholder="Mevcut Şifre (PIN)..."
                        className="w-full max-w-xs rounded-xl border border-white/15 bg-[#0F1115] px-3.5 py-2 text-xs text-white"
                      />
                    )}
                    {(journalLock.type === "PATTERN" ||
                      journalLock.type === "BOTH") && (
                      <PatternLockGrid
                        value={oldPattern}
                        onChange={setOldPattern}
                        label="Mevcut Desenini Çiz"
                      />
                    )}
                  </div>
                )}

                {/* Yeni Kilit Türü Seçimi */}
                <div className="space-y-2">
                  <div className="text-xs text-gray-300">Yeni Güvenlik Yöntemi:</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: "NONE", label: "Kilitsiz" },
                        { id: "PIN", label: "Sadece Şifre" },
                        { id: "PATTERN", label: "Sadece Desen" },
                        { id: "BOTH", label: "Şifre + Desen" },
                      ] as { id: JournalLockType; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNextLockType(opt.id)}
                        className={`rounded-xl py-2 px-3 text-xs font-medium transition ${
                          nextLockType === opt.id
                            ? "bg-indigo-600 text-white"
                            : "border border-white/10 bg-[#0F1115] text-gray-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(nextLockType === "PIN" || nextLockType === "BOTH") && (
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Yeni Şifre / PIN (en az 4 karakter)"
                    className="w-full max-w-xs rounded-xl border border-white/10 bg-[#0F1115] px-4 py-2.5 text-sm text-white focus:outline-none"
                  />
                )}

                {(nextLockType === "PATTERN" || nextLockType === "BOTH") && (
                  <PatternLockGrid
                    value={newPattern}
                    onChange={setNewPattern}
                    label="Yeni Desenini Çiz (En az 3 nokta)"
                  />
                )}

                {secError && (
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {secError}
                  </div>
                )}

                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Güvenlik Ayarını Kaydet
                </button>
              </>
            )}
          </form>
          )}

          {tab === "SUPPORT" && (
            <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-300">
                <LifeBuoy className="h-4 w-4" />
                <h3 className="text-sm font-semibold">Destek Talebi Oluştur</h3>
              </div>
              <p className="text-xs text-gray-400">
                Hesabın, uygulama veya yaşadığın başka bir sorun hakkında bize
                yaz. Günlük notların destek ekibiyle paylaşılmaz.
              </p>
              <div className="space-y-2">
                <textarea
                  value={ticketReason}
                  onChange={(e) => setTicketReason(e.target.value)}
                  placeholder="Talebini veya yaşadığın sorunu ayrıntılı olarak yaz..."
                  rows={4}
                  maxLength={4000}
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#0F1115] px-3.5 py-2 text-xs text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!ticketReason.trim()}
                  onClick={() => {
                    createSupportTicket(ticketReason, "GENERAL");
                    setTicketReason("");
                  }}
                  className="rounded-xl bg-amber-500/20 px-4 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Destek Talebi Aç
                </button>
              </div>

              {supportTickets.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                  <div className="text-[11px] font-semibold text-gray-300">
                    Destek Taleplerin
                  </div>
                  {supportTickets.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0F1115] p-3 text-xs"
                    >
                      <div>
                        <div className="font-medium text-white">{t.reason}</div>
                        <div className="text-[10px] text-gray-400">
                          {t.createdAt}
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          t.status === "OPEN"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {t.status === "OPEN"
                          ? "Yetkili İnceliyor"
                          : t.category === "JOURNAL_RESET"
                            ? "Kilidin Sıfırlandı"
                            : "Çözüldü"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "ACCOUNT" && !isGuest && (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-950/15 p-6 space-y-3">
              <h3 className="text-sm font-semibold text-rose-200">
                Hesabı Kalıcı Olarak Sil
              </h3>
              <p className="text-xs leading-relaxed text-gray-400">
                Hesabın, profilin, paylaşımların, arkadaşlık isteklerin ve
                hesabına bağlı sunucu verileri silinir. Bu işlem geri alınamaz.
              </p>
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: "Hesabını Kalıcı Olarak Sil",
                    message:
                      "Hesabın ve hesabına bağlı sunucu verileri kalıcı olarak silinecek. Devam etmek istiyor musun?",
                    confirmLabel: "Hesabı Kalıcı Olarak Sil",
                    onConfirm: async () => {
                      const result = await deleteOwnAccount();
                      if (!result.ok) {
                        showToast(result.error || "Hesap silinemedi.");
                      }
                    },
                  })
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Hesabımı Sil
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5. Kaydettiklerim */}
      {tab === "SAVED" && (
        <div className="space-y-4">
          {savedPosts.length === 0 ? (
            <p className="text-xs text-gray-400">
              Henüz kaydettiğin bir şarkı, cümle veya kitap alıntısı yok.
            </p>
          ) : (
            savedPosts.map((p) => <PostCard key={p.id} post={p} />)
          )}
        </div>
      )}

      {/* 6. Beğendiklerim */}
      {tab === "LIKED" && (
        <div className="space-y-4">
          {likedPosts.length === 0 ? (
            <p className="text-xs text-gray-400">
              Henüz beğendiğin bir paylaşım yok.
            </p>
          ) : (
            likedPosts.map((p) => <PostCard key={p.id} post={p} />)
          )}
        </div>
      )}



      {showTwoFactorDialog && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="two-factor-dialog-title"
            onSubmit={async (event) => {
              event.preventDefault();
              setTwoFactorError(null);
              try {
                const response = await fetch("/api/auth/two-factor", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ enabled: true, code: twoFactorCode.trim() }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || "Kod doğrulanamadı.");
                setTwoFactorEnabled(true);
                setShowTwoFactorDialog(false);
                showToast("İki adımlı doğrulama açıldı.");
              } catch (error) {
                setTwoFactorError(error instanceof Error ? error.message : "Kod doğrulanamadı.");
              }
            }}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-[#151821] p-5 text-white shadow-2xl"
          >
            <div>
              <h2 id="two-factor-dialog-title" className="text-base font-semibold">
                E-posta kodunu doğrula
              </h2>
              <p className="mt-1 text-sm text-gray-400">
                İki adımlı doğrulamayı açmak için gönderdiğimiz 6 haneli kodu gir.
              </p>
            </div>
            <input
              autoFocus
              inputMode="numeric"
              maxLength={6}
              value={twoFactorCode}
              onChange={(event) =>
                setTwoFactorCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-center text-lg tracking-[0.3em] text-white"
            />
            {twoFactorError && <p role="alert" className="text-sm text-rose-300">{twoFactorError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTwoFactorDialog(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={twoFactorCode.length !== 6}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Doğrula
              </button>
            </div>
          </form>
        </div>
      )}

      {showPasswordResetDialog && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-reset-dialog-title"
            onSubmit={async (event) => {
              event.preventDefault();
              setPasswordResetError(null);
              try {
                const response = await fetch("/api/auth/verify-email", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    email: passwordResetEmail,
                    code: passwordResetCode.trim(),
                    purpose: "password-reset",
                    password: passwordResetNewPassword,
                  }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || "Şifre sıfırlanamadı.");
                setShowPasswordResetDialog(false);
                setPasswordResetCode("");
                setPasswordResetNewPassword("");
                showToast("Şifren e-posta doğrulamasıyla sıfırlandı.");
              } catch (error) {
                setPasswordResetError(error instanceof Error ? error.message : "Şifre sıfırlanamadı.");
              }
            }}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-[#151821] p-5 text-white shadow-2xl"
          >
            <div>
              <h2 id="password-reset-dialog-title" className="text-base font-semibold">
                Şifreyi e-posta ile sıfırla
              </h2>
              <p className="mt-1 text-sm text-gray-400">
                {passwordResetEmail} adresine gönderilen kodu ve en az 8 karakterli yeni şifreni gir.
              </p>
            </div>
            <input
              autoFocus
              inputMode="numeric"
              maxLength={6}
              value={passwordResetCode}
              onChange={(event) =>
                setPasswordResetCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="E-posta kodu"
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-center text-lg tracking-[0.3em] text-white"
            />
            <input
              type="password"
              minLength={8}
              required
              value={passwordResetNewPassword}
              onChange={(event) => setPasswordResetNewPassword(event.target.value)}
              placeholder="Yeni şifre (en az 8 karakter)"
              className="w-full rounded-xl border border-white/10 bg-[#0F1115] px-4 py-3 text-sm text-white"
            />
            {passwordResetError && <p role="alert" className="text-sm text-rose-300">{passwordResetError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasswordResetDialog(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={passwordResetCode.length !== 6 || passwordResetNewPassword.length < 8}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Şifreyi güncelle
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
