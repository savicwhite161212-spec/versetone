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
  onAuthHandoff: (
    callback: (result: DesktopAuthHandoff) => void
  ) => () => void;
}

declare global {
  interface Window {
    versetoneDesktop?: VersetoneDesktopApi;
  }
}

export {};
