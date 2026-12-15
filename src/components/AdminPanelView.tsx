"use client";

import React, { useMemo, useState } from "react";
import { Flag, ShieldCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";

export function AdminPanelView() {
  const {
    isAdmin,
    isAdminVerified,
    adminInitialPasswordHint,
    verifyAdminPassword,
    reports,
    resolveReport,
    setActiveSection,
  } = useApp();
  const [password, setPassword] = useState("");
  const [hasPasswordError, setHasPasswordError] = useState(false);

  const sortedReports = useMemo(
    () =>
      [...reports].sort((a, b) => {
        if (a.status !== b.status) return a.status === "OPEN" ? -1 : 1;
        const aTime = a.createdAtMs || Number(a.id.replace(/\D+/g, "")) || 0;
        const bTime = b.createdAtMs || Number(b.id.replace(/\D+/g, "")) || 0;
        return bTime - aTime;
      }),
    [reports]
  );

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 pt-24 text-center space-y-4">
        <p className="text-sm text-rose-300">
          Bu sayfaya erişim yetkin bulunmuyor.
        </p>
        <button
          onClick={() => setActiveSection("FEED")}
          className="rounded-xl bg-white/10 px-4 py-2 text-xs text-white"
        >
          Akışa Dön
        </button>
      </div>
    );
  }

  if (!isAdminVerified) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4 pt-16">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const verified = verifyAdminPassword(password);
            setHasPasswordError(!verified);
            if (verified) setPassword("");
          }}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-indigo-500/30 bg-[#151821]/95 p-6 text-center shadow-2xl"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">
              Yetkili Doğrulaması
            </h1>
            <p className="mt-1 text-xs text-gray-400">
              Bildirimleri görüntülemek için yetkili şifreni gir.
            </p>
            {adminInitialPasswordHint && (
              <p className="mt-2 text-[10px] text-indigo-300/80">
                İlk şifren: <code>{adminInitialPasswordHint}</code>
              </p>
            )}
          </div>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setHasPasswordError(false);
            }}
            placeholder="Yetkili şifresi"
            className="w-full rounded-xl border border-white/15 bg-[#0F1115] px-4 py-3 text-center text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          {hasPasswordError && (
            <p className="text-xs text-rose-400">Yetkili şifresi hatalı.</p>
          )}
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Bildirimleri Aç
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 pt-18 pb-28">
      <div className="flex items-center gap-3">
        <Flag className="h-7 w-7 text-rose-400" />
        <div>
          <h1 className="text-2xl font-bold text-white">Bildirimler</h1>
          <p className="text-xs text-gray-400">
            Yetkili panelinde yalnızca kullanıcı bildirimleri gösterilir.
          </p>
        </div>
      </div>

      {sortedReports.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#151821]/90 p-6 text-sm text-gray-400">
          İncelenecek bildirim yok.
        </div>
      ) : (
        <div className="space-y-3">
          {sortedReports.map((report) => (
            <article
              key={report.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-white/10 bg-[#151821]/90 p-4"
            >
              <div className="min-w-0 space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                    {report.targetType === "POST"
                      ? "Paylaşım"
                      : report.targetType === "ROOM"
                      ? "Oda / Sohbet"
                      : "Hesap"}
                  </span>
                  <span className="font-semibold text-white">
                    {report.targetLabel}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      report.status === "OPEN"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {report.status === "OPEN" ? "Yeni" : "İncelendi"}
                  </span>
                </div>
                <p className="text-gray-300">Sebep: {report.reason}</p>
                <p className="text-[10px] text-gray-500">
                  Bildiren: {report.reporterNickname} · {report.createdAt}
                </p>
              </div>
              {report.status === "OPEN" && (
                <button
                  type="button"
                  onClick={() => resolveReport(report.id)}
                  className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400"
                >
                  İncelendi olarak işaretle
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
