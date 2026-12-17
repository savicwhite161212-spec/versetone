"use client";

import { useEffect } from "react";
import { useApp } from "@/context/AppContext";

export function ServerBackupSync() {
  const { currentEmail, currentUser, isGuest } = useApp();

  useEffect(() => {
    const desktop = window.versetoneDesktop;
    if (
      isGuest ||
      !currentEmail ||
      !desktop?.saveServerBackup
    ) {
      return;
    }

    let active = true;
    let inFlight = false;
    const controller = new AbortController();
    const saveServerBackup = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const response = await fetch("/api/server-backup", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        const result = (await response.json()) as {
          ok?: boolean;
          error?: string;
          backup?: unknown;
        };
        if (!response.ok || !result.ok || !result.backup) {
          throw new Error(result.error || "Sunucu yedeği alınamadı.");
        }
        const backup = result.backup as {
          account?: { email?: unknown };
        };
        if (
          !active ||
          typeof backup.account?.email !== "string" ||
          backup.account.email.trim().toLowerCase() !==
            currentEmail.trim().toLowerCase()
        ) {
          return;
        }
        const saved = await desktop.saveServerBackup(result.backup);
        if (!saved) throw new Error("Şifreli yedek bilgisayara kaydedilemedi.");
      } catch (error) {
        if (active) console.error("Sunucu yedeği eşitlenemedi.", error);
      } finally {
        inFlight = false;
      }
    };

    void saveServerBackup();
    const intervalId = window.setInterval(() => {
      void saveServerBackup();
    }, 30 * 60 * 1000);
    window.addEventListener("online", saveServerBackup);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
      window.removeEventListener("online", saveServerBackup);
    };
  }, [currentEmail, currentUser.id, isGuest]);

  return null;
}
