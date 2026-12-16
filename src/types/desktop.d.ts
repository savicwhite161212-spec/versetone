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
}

declare global {
  interface Window {
    versetoneDesktop?: VersetoneDesktopApi;
  }
}

export {};
