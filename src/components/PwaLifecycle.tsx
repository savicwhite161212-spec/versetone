"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const subscribeToInstalledState = (callback: () => void) => {
  const displayMode = window.matchMedia("(display-mode: standalone)");
  displayMode.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    displayMode.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
};

const isRunningAsInstalledApp = () =>
  navigator.userAgent.toLowerCase().includes(" electron/") ||
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const subscribeToNothing = () => () => {};
const isIosDevice = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) &&
  !(window as Window & { MSStream?: unknown }).MSStream;

export function PwaLifecycle() {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [updateWorker, setUpdateWorker] = useState<ServiceWorker | null>(null);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const reloadAfterUpdateRef = useRef(false);
  const reloadFallbackRef = useRef<number | null>(null);
  const isInstalled = useSyncExternalStore(
    subscribeToInstalledState,
    isRunningAsInstalledApp,
    () => false
  );
  const isIos = useSyncExternalStore(
    subscribeToNothing,
    isIosDevice,
    () => false
  );

  useEffect(() => {
    let registration: ServiceWorkerRegistration | null = null;
    let disposed = false;
    let isReloading = false;
    let updateTimer: number | null = null;
    let updateFoundHandler: (() => void) | null = null;

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => setInstallPrompt(null);
    const handleControllerChange = () => {
      if (!reloadAfterUpdateRef.current || isReloading) return;
      isReloading = true;
      if (reloadFallbackRef.current !== null) {
        window.clearTimeout(reloadFallbackRef.current);
      }
      window.location.reload();
    };
    const checkForUpdates = () => {
      if (document.visibilityState === "visible") {
        registration?.update().catch(() => {});
      }
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    if (
      process.env.NODE_ENV === "production" &&
      !navigator.userAgent.toLowerCase().includes(" electron/") &&
      "serviceWorker" in navigator &&
      window.isSecureContext
    ) {
      const register = async () => {
        try {
          const nextRegistration = await navigator.serviceWorker.register(
            "/sw.js",
            { scope: "/", updateViaCache: "none" }
          );
          if (disposed) return;
          registration = nextRegistration;

          const inspectWorker = (worker: ServiceWorker | null) => {
            if (
              worker?.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setUpdateWorker(worker);
            }
          };

          inspectWorker(registration.waiting);
          updateFoundHandler = () => {
            const installing = registration?.installing;
            if (!installing) return;
            const handleStateChange = () => {
              inspectWorker(installing);
              if (installing.state === "installed") {
                installing.removeEventListener("statechange", handleStateChange);
              }
            };
            installing.addEventListener("statechange", handleStateChange);
          };
          registration.addEventListener("updatefound", updateFoundHandler);

          updateTimer = window.setInterval(
            checkForUpdates,
            60 * 60 * 1000
          );
          document.addEventListener("visibilitychange", checkForUpdates);
          window.addEventListener("focus", checkForUpdates);
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            handleControllerChange
          );
          checkForUpdates();
        } catch (error) {
          if (!disposed) {
            console.error("Versetone güncelleme denetimi başlatılamadı.", error);
          }
        }
      };

      void register();
    }

    return () => {
      disposed = true;
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      document.removeEventListener("visibilitychange", checkForUpdates);
      window.removeEventListener("focus", checkForUpdates);
      navigator.serviceWorker?.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
      if (updateTimer !== null) window.clearInterval(updateTimer);
      if (reloadFallbackRef.current !== null) {
        window.clearTimeout(reloadFallbackRef.current);
      }
      if (registration && updateFoundHandler) {
        registration.removeEventListener("updatefound", updateFoundHandler);
      }
    };
  }, []);

  const install = async () => {
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
      }
    } catch (error) {
      console.error("Versetone yükleme isteği başlatılamadı.", error);
      setInstallPrompt(null);
      setShowInstallHelp(true);
    }
  };

  const applyUpdate = () => {
    if (!updateWorker) return;
    setIsApplyingUpdate(true);
    reloadAfterUpdateRef.current = true;
    updateWorker.postMessage({ type: "SKIP_WAITING" });
    reloadFallbackRef.current = window.setTimeout(
      () => window.location.reload(),
      8000
    );
  };

  return (
    <>
      {!isInstalled && installPrompt && (
        <aside className="fixed bottom-4 right-4 z-[200] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-indigo-400/30 bg-[#151821]/95 p-3 text-white shadow-2xl backdrop-blur-xl">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Versetone&apos;u yükle</p>
            <p className="text-xs text-gray-300">
              Siteyi uygulama gibi aç; güncellemeleri sunucudan al.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void install()}
            className="shrink-0 rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Yükle
          </button>
          <button
            type="button"
            onClick={() => setInstallPrompt(null)}
            aria-label="Yükleme önerisini kapat"
            className="shrink-0 rounded-md px-2 py-1 text-gray-400 hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </aside>
      )}

      {!isInstalled && isIos && (
        <aside className="fixed bottom-4 right-4 z-[200] max-w-[calc(100vw-2rem)] rounded-xl border border-indigo-400/30 bg-[#151821]/95 p-3 text-white shadow-2xl backdrop-blur-xl">
          {!showInstallHelp ? (
            <button
              type="button"
              onClick={() => setShowInstallHelp(true)}
              className="text-sm font-semibold text-indigo-200"
            >
              Versetone&apos;u ana ekrana ekle
            </button>
          ) : (
            <div className="flex items-start gap-3">
              <p className="max-w-xs text-xs leading-relaxed text-gray-200">
                Safari&apos;de Paylaş düğmesine, ardından “Ana Ekrana Ekle”ye
                dokun. Sonraki site güncellemeleri sunucudan gelir.
              </p>
              <button
                type="button"
                onClick={() => setShowInstallHelp(false)}
                aria-label="Yükleme bilgisini kapat"
                className="shrink-0 rounded-md px-2 py-1 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>
          )}
        </aside>
      )}

      {updateWorker && (
        <aside
          role="status"
          className="fixed right-4 top-4 z-[210] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-emerald-400/30 bg-[#151821]/95 p-3 text-white shadow-2xl backdrop-blur-xl"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold">Versetone güncellemesi hazır</p>
            <p className="text-xs text-gray-300">
              Yenileyince yeni sürüm açılır.
            </p>
          </div>
          <button
            type="button"
            onClick={applyUpdate}
            disabled={isApplyingUpdate}
            className="shrink-0 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {isApplyingUpdate ? "Yenileniyor…" : "Şimdi yenile"}
          </button>
        </aside>
      )}
    </>
  );
}
