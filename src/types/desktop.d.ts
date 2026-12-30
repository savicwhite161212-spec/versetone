import type { UserProfile } from "@/types/persona";

interface DesktopAuthHandoff {
  email?: string;
  profile?: UserProfile;
  error?: string;
}

interface VersetoneDesktopApi {
  isDesktopApp: boolean;
  platform: string;
  version: string;
  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;
  retryLocalServer: () => Promise<boolean>;
  checkForUpdates: () => Promise<boolean>;
  onAuthHandoff: (
    callback: (result: DesktopAuthHandoff) => void
  ) => () => void;
  getUpdateState: () => Promise<{
    status: "idle" | "checking" | "downloading" | "downloaded";
    percent: number;
  }>;
  onUpdateState: (
    callback: (state: {
      status: "idle" | "checking" | "downloading" | "downloaded";
      percent: number;
    }) => void
  ) => () => void;
  installUpdate: () => Promise<boolean>;
  showMessageNotification: (notification: {
    conversationId: string;
    messageId?: string;
    title: string;
    body: string;
    silent: boolean;
    activeSection?: string;
    activeConversationId?: string | null;
  }) => void;
  setNotificationContext: (context: {
    userId: string | null;
    enabled: boolean;
    doNotDisturb: boolean;
    silent: boolean;
    mutedConversationIds: string[];
  }) => void;
  onOpenConversation: (callback: (conversationId: string) => void) => () => void;
  saveServerBackup: (backup: unknown) => Promise<boolean>;
  setGlobalShortcuts: (
    shortcuts: Record<string, string>
  ) => Promise<{ failed: string[] }>;
  onGlobalShortcut: (
    callback: (
      action: "PLAY_PAUSE" | "NEXT_TRACK" | "PREV_TRACK" | "MUTE" | "DEAFEN"
    ) => void
  ) => () => void;
  getDisplaySources: () => Promise<Array<{
    id: string;
    name: string;
    thumbnail: string;
    type: string;
  }>>;
  selectDisplaySource: (sourceId: string) => Promise<boolean>;
  cancelDisplaySource: () => Promise<boolean>;
}

declare global {
  interface Window {
    versetoneDesktop?: VersetoneDesktopApi;
  }
}

export {};
