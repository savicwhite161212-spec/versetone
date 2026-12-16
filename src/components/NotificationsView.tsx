"use client";

import { Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { useApp } from "@/context/AppContext";

export function NotificationsView() {
  const {
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    deleteNotification,
    deleteReadNotifications,
    setActiveSection,
  } = useApp();
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const readCount = notifications.length - unreadCount;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-3 pb-28 pt-18 sm:px-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Bildirimler</h1>
          <p className="mt-1 text-xs text-gray-400">
            {unreadCount > 0 ? `${unreadCount} okunmamış bildirim` : "Hepsi okundu"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={markAllNotificationsRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/25 bg-indigo-400/10 px-3 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-400/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Tümünü okundu işaretle
          </button>
          <button
            type="button"
            onClick={deleteReadNotifications}
            disabled={readCount === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-400/25 bg-rose-400/10 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Okunanları sil
          </button>
        </div>
      </header>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#151821]/85 px-5 py-12 text-center">
          <Bell className="mx-auto h-8 w-8 text-gray-500" />
          <p className="mt-3 text-sm font-medium text-gray-300">Bildirim yok</p>
          <p className="mt-1 text-xs text-gray-500">
            Yeni bildirimlerin burada görünecek.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <article
              key={notification.id}
              className={`flex items-start gap-3 rounded-xl border p-3 ${
                notification.read
                  ? "border-white/10 bg-[#151821]/70"
                  : "border-indigo-500/25 bg-indigo-500/10"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  markNotificationRead(notification.id);
                  if (notification.targetSection) {
                    setActiveSection(notification.targetSection);
                  }
                }}
                className="min-w-0 flex-1 text-left"
              >
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-white">
                    {notification.title}
                  </span>
                  {!notification.read && (
                    <span className="shrink-0 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] text-indigo-200">
                      Yeni
                    </span>
                  )}
                </span>
                <span className="mt-1 block whitespace-pre-wrap break-words text-xs leading-5 text-gray-300">
                  {notification.body}
                </span>
                <span className="mt-2 block text-[10px] text-gray-500">
                  {notification.createdAt}
                </span>
              </button>
              <div className="flex shrink-0 items-center gap-1">
                {!notification.read && (
                  <button
                    type="button"
                    title="Okundu işaretle"
                    aria-label="Okundu işaretle"
                    onClick={() => markNotificationRead(notification.id)}
                    className="rounded-lg p-2 text-emerald-300 transition hover:bg-emerald-500/15"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  title="Bildirimi sil"
                  aria-label="Bildirimi sil"
                  onClick={() => deleteNotification(notification.id)}
                  className="rounded-lg p-2 text-gray-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
