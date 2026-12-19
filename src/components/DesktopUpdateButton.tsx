"use client";

import { Download, LoaderCircle, RotateCw } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type UpdateState = {
  status: "idle" | "checking" | "downloading" | "downloaded";
  percent: number;
};

const IDLE_STATE: UpdateState = { status: "idle", percent: 0 };
const subscribeToNoDesktopEvents = () => () => {};
const getIsDesktopApp = () =>
  Boolean(window.versetoneDesktop?.isDesktopApp);

export function DesktopUpdateButton() {
  const [updateState, setUpdateState] = useState(IDLE_STATE);
  const [installing, setInstalling] = useState(false);
  const updateEventVersionRef = useRef(0);
  const isDesktopApp = useSyncExternalStore(
    subscribeToNoDesktopEvents,
    getIsDesktopApp,
    () => false
  );

  useEffect(() => {
    const desktop = window.versetoneDesktop;
    if (!desktop?.getUpdateState || !desktop.onUpdateState) return;

    const unsubscribe = desktop.onUpdateState((state) => {
      updateEventVersionRef.current += 1;
      setUpdateState(state);
    });
    void desktop
      .getUpdateState()
      .then((state) => {
        if (updateEventVersionRef.current === 0) setUpdateState(state);
      })
      .catch((error) => {
        console.error("Güncelleme durumu alınamadı.", error);
      });

    return unsubscribe;
  }, []);

  if (!isDesktopApp) return null;

  const isReady = updateState.status === "downloaded";
  const isBusy =
    updateState.status === "checking" || updateState.status === "downloading";
  if (
    updateState.status === "idle" ||
    updateState.status === "checking"
  ) {
    return null;
  }

  const label = installing
    ? "Uygulama yeniden başlatılıyor"
    : isReady
      ? "Güncellemeyi yükle ve yeniden başlat"
      : updateState.status === "downloading"
        ? `Güncelleme indiriliyor: %${updateState.percent}`
        : `Güncelleme indiriliyor: %${updateState.percent}`;

  return (
    <button
      type="button"
      disabled={isBusy || installing}
      title={label}
      aria-label={label}
      onClick={async () => {
        if (isBusy || installing) return;
        try {
          if (isReady) {
            setInstalling(true);
            const accepted = await window.versetoneDesktop?.installUpdate();
            if (!accepted) setInstalling(false);
            return;
          }
          await window.versetoneDesktop?.checkForUpdates();
        } catch (error) {
          console.error("Güncelleme işlemi başarısız.", error);
          setInstalling(false);
        }
      }}
      className={`pointer-events-auto inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border px-2.5 text-xs font-medium shadow-lg backdrop-blur-md transition disabled:cursor-default disabled:opacity-80 ${
        isReady
          ? "border-emerald-400/25 bg-[#151821]/90 text-emerald-200 hover:bg-emerald-500/15"
          : "border-white/10 bg-[#151821]/90 text-gray-200 hover:bg-white/10"
      }`}
    >
      {installing || isBusy ? (
        <LoaderCircle className="h-4 w-4 animate-spin" />
      ) : isReady ? (
        <Download className="h-4 w-4" />
      ) : (
        <RotateCw className="h-4 w-4" />
      )}
      <span className="hidden sm:inline">
        {installing
          ? "Yeniden başlatılıyor"
          : isReady
            ? "Güncellemeyi yükle"
            : updateState.status === "downloading"
              ? `%${updateState.percent}`
              : `%${updateState.percent}`}
      </span>
    </button>
  );
}
