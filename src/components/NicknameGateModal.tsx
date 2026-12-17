"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Sparkles, ArrowRight, Eye, LogIn, UserPlus, X } from "lucide-react";
import { NICKNAME_PLACEHOLDERS } from "@/lib/constants";
import { getNicknameValidationErrors } from "@/lib/nickname";
import { LEGAL_DOCUMENT_VERSION } from "@/lib/legal";
import { useApp } from "@/context/AppContext";

const GoogleGIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

const subscribeToNoDesktopEvents = () => () => {};
const getIsDesktopApp = () =>
  typeof window !== "undefined" &&
  Boolean(window.versetoneDesktop?.isDesktopApp);
const DESKTOP_LOGIN_URL =
  "https://versetone-eta.vercel.app/home?desktopReturn=1";

export function NicknameGateModal() {
  const {
    showNicknameModal,
    setShowNicknameModal,
    registerAccount,
    loginAccount,
    loginWithGoogle,
    pendingGoogleUser,
    setPendingGoogleUser,
    enterAsGuest,
    apiBaseUrl,
  } = useApp();

  const [mode, setMode] = useState<"REGISTER" | "LOGIN" | "GOOGLE_NICKNAME" | "FORGOT" | "VERIFY">(
    "LOGIN"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [legalError, setLegalError] = useState<string | null>(null);
  const [activeLegalDocument, setActiveLegalDocument] = useState<
    "terms" | "privacy" | null
  >(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [verificationPurpose, setVerificationPurpose] = useState<"register" | "password-reset" | "two-factor">("register");
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [showDesktopLoginConfirm, setShowDesktopLoginConfirm] = useState(false);
  const isDesktopApp = useSyncExternalStore(
    subscribeToNoDesktopEvents,
    getIsDesktopApp,
    () => false
  );

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  useEffect(() => {
    if (!showNicknameModal) return;
    if (pendingGoogleUser) {
      setMode("GOOGLE_NICKNAME");
      setNickname(pendingGoogleUser.name || "");
      setError(null);
    } else {
      setMode("LOGIN");
      setError(null);
    }
  }, [showNicknameModal, pendingGoogleUser]);

  useEffect(() => {
    if (!showNicknameModal) return;
    const id = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % NICKNAME_PLACEHOLDERS.length);
    }, 2800);
    return () => clearInterval(id);
  }, [showNicknameModal]);

  if (!showNicknameModal) return null;

  const passwordRules = [
    { label: "En az 8 karakter", valid: password.length >= 8 },
  ];
  const nicknameErrors = getNicknameValidationErrors(nickname);
  const nicknameLength = Array.from(nickname.trim()).length;

  const handleGoogleRedirectLogin = async () => {
    setError(null);
    if (isDesktopApp) {
      window.open(DESKTOP_LOGIN_URL, "_blank", "noopener,noreferrer");
      return;
    }
    if (!googleClientId) {
      setError("Google Client ID yapılandırılmamış.");
      return;
    }

    setIsGoogleLoading(true);

    const waitForGoogle = async () => {
      if ((window as unknown as { google?: unknown }).google) return;
      await new Promise<void>((resolve, reject) => {
        const existing = document.getElementById("google-gsi-client") as HTMLScriptElement | null;
        const script = existing || document.createElement("script");
        script.id = "google-gsi-client";
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        const onLoad = () => resolve();
        const onError = () => reject(new Error("Google giriş scripti yüklenemedi."));
        script.addEventListener("load", onLoad, { once: true });
        script.addEventListener("error", onError, { once: true });
        if (!existing) document.head.appendChild(script);
        window.setTimeout(() => reject(new Error("Google giriş altyapısı zaman aşımına uğradı.")), 10000);
      });
    };

    try {
      await waitForGoogle();
    } catch (reason) {
      setIsGoogleLoading(false);
      setError(reason instanceof Error ? reason.message : "Google giriş altyapısı yüklenemedi.");
      return;
    }

    const google = (window as unknown as {
      google?: {
        accounts?: {
          oauth2?: {
            initTokenClient: (config: {
              client_id: string;
              scope: string;
              callback: (response: { access_token?: string; error?: string }) => void;
              error_callback?: (error: { type?: string; message?: string }) => void;
            }) => { requestAccessToken: (options?: { prompt?: string }) => void };
          };
        };
      };
    }).google;

    if (!google?.accounts?.oauth2) {
      setIsGoogleLoading(false);
      setError("Google giriş altyapısı yüklenemedi. Sayfayı yenileyip tekrar dene.");
      return;
    }

    const redirectFallback = () => {
      if (
        new URLSearchParams(window.location.search).get("desktopReturn") ===
        "1"
      ) {
        window.sessionStorage.setItem("versetoneDesktopReturn", "1");
      }
      const redirectUri = `${window.location.origin}/home`;
      const params = new URLSearchParams({
        client_id: googleClientId,
        redirect_uri: redirectUri,
        response_type: "token",
        scope: "openid email profile",
        include_granted_scopes: "true",
        prompt: "select_account",
      });
      window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    };

    const client = google.accounts.oauth2.initTokenClient({
      client_id: googleClientId,
      scope: "openid email profile",
      error_callback: (googleError) => {
        setIsGoogleLoading(false);
        const type = String(googleError.type || "").toLowerCase();
        if (type.includes("popup") || type.includes("blocked") || type.includes("failed")) {
          redirectFallback();
          return;
        }
        setError(googleError.message || "Google giriş penceresi açılamadı.");
      },
      callback: async (response) => {
        if (!response.access_token) {
          setError(response.error || "Google oturumu başlatılamadı.");
          return;
        }

        try {
          const base = apiBaseUrl || "";
          const res = await fetch(`${base}/api/auth/google`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accessToken: response.access_token }),
          });
          const data = await res.json() as {
            ok?: boolean;
            found?: boolean;
            email?: string;
            name?: string;
            picture?: string;
            profile?: unknown;
            error?: string;
          };

          if (!data?.ok || !data.email) {
            setError(data.error || "Google hesabı doğrulanamadı.");
            return;
          }

          if (data.found && data.profile) {
            const result = await loginWithGoogle(
              data.email,
              String(data.name || "Google Kullanıcısı"),
              data.picture
            );
            if (!result.ok) {
              setError(result.error || "Google ile giriş yapılamadı.");
            }
            return;
          }

          setPendingGoogleUser({
            email: data.email,
            name: data.name,
            picture: data.picture,
            accessToken: response.access_token,
          });
          setAcceptedTerms(false);
          setAcceptedPrivacy(false);
          setLegalError(null);
        } catch {
          setError("Google hesabı bağlanırken hata oluştu.");
        }
      },
    });

    setIsGoogleLoading(false);
    client.requestAccessToken({ prompt: "select_account" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "FORGOT") {
      if (!email.includes("@")) {
        setError("Geçerli bir e-posta adresi gir.");
        return;
      }
      try {
        const response = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Sıfırlama kodu gönderilemedi.");
        setPendingVerificationEmail(email.trim().toLowerCase());
        setVerificationPurpose("password-reset");
        setVerificationCode("");
        setMode("VERIFY");
        setError(null);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Sıfırlama isteği başarısız.");
      }
    } else if (mode === "VERIFY") {
      if (!/^\d{6}$/.test(verificationCode)) {
        setError("6 haneli doğrulama kodunu gir.");
        return;
      }
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: pendingVerificationEmail,
          code: verificationCode,
          purpose: verificationPurpose,
          password: verificationPurpose === "password-reset" ? password : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Kod doğrulanamadı.");
        return;
      }
      if (verificationPurpose === "two-factor" && result.account) {
        try {
          const stored = JSON.parse(localStorage.getItem("satir_arasi_accounts_v1") || "[]");
          const accounts = Array.isArray(stored) ? stored : [];
          const cleanEmail = pendingVerificationEmail;
          localStorage.setItem(
            "satir_arasi_accounts_v1",
            JSON.stringify([
              ...accounts.filter((account: { email?: string }) => account.email !== cleanEmail),
              {
                id: `acc_2fa_${result.account.profile.id}`,
                email: cleanEmail,
                password: "",
                profile: result.account.profile,
              },
            ])
          );
        } catch {}
        window.location.reload();
        return;
      }
      if (verificationPurpose === "register" && result.account) {
        try {
          const stored = JSON.parse(localStorage.getItem("satir_arasi_accounts_v1") || "[]");
          const accounts = Array.isArray(stored) ? stored : [];
          const cleanEmail = pendingVerificationEmail;
          localStorage.setItem(
            "satir_arasi_accounts_v1",
            JSON.stringify([
              ...accounts.filter((account: { email?: string }) => account.email !== cleanEmail),
              {
                id: `acc_verified_${result.account.profile.id}`,
                email: cleanEmail,
                password,
                profile: result.account.profile,
              },
            ])
          );
        } catch {}
        window.location.reload();
        return;
      }
      setPassword("");
      setVerificationCode("");
      setPendingVerificationEmail("");
      setMode("LOGIN");
      setError("Şifren değiştirildi. Yeni şifrenle giriş yap.");
    } else if (mode === "REGISTER") {
      if (!passwordRules.every((rule) => rule.valid)) {
        setError("Şifren en az 8 karakter olmalı.");
        return;
      }
      if (nicknameErrors.length > 0) return;
      if (!acceptedTerms || !acceptedPrivacy) {
        setLegalError("Kayıt için iki belgeyi de kabul etmelisin.");
        return;
      }
      const res = await registerAccount(email, password, nickname, {
        termsAccepted: acceptedTerms,
        privacyAccepted: acceptedPrivacy,
      });
      if (!res.ok) {
        setError(res.error || "Kayıt olunamadı.");
      } else {
        setPendingVerificationEmail(email.trim().toLowerCase());
        setVerificationPurpose("register");
        setMode("VERIFY");
      }
    } else if (mode === "LOGIN") {
      const res = await loginAccount(email, password);
      if (res.requiresTwoFactor) {
        setPendingVerificationEmail(res.email || email.trim().toLowerCase());
        setVerificationPurpose("two-factor");
        setVerificationCode("");
        setMode("VERIFY");
      } else if (!res.ok) {
        setError(res.error || "Giriş yapılamadı.");
      }
    } else if (mode === "GOOGLE_NICKNAME" && pendingGoogleUser) {
      if (nicknameErrors.length > 0) return;
      if (!acceptedTerms || !acceptedPrivacy) {
        setLegalError("Kayıt için iki belgeyi de kabul etmelisin.");
        return;
      }
      const res = await loginWithGoogle(
        pendingGoogleUser.email,
        nickname,
        pendingGoogleUser.picture,
        pendingGoogleUser.accessToken,
        { termsAccepted: acceptedTerms, privacyAccepted: acceptedPrivacy }
      );
      if (!res.ok) {
        setError(res.error || "Nickname kaydedilemedi.");
      } else {
        setPendingGoogleUser(null);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#151821] p-7 shadow-2xl my-8">
        <button
          onClick={() => {
            setPendingGoogleUser(null);
            setShowNicknameModal(false);
            setAcceptedTerms(false);
            setAcceptedPrivacy(false);
            setLegalError(null);
            setShowDesktopLoginConfirm(false);
          }}
          aria-label="Kapat"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-2.5 text-indigo-400">
          <Sparkles className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-widest">
            Satır Arası
          </span>
        </div>

        <h1 className="text-xl font-semibold text-white">
          {mode === "REGISTER"
            ? "Hesap Oluştur"
            : mode === "GOOGLE_NICKNAME"
            ? "Google Hesabın İçin Nickname Seç"
            : mode === "FORGOT"
            ? "Şifremi Unuttum"
            : mode === "VERIFY"
            ? "E-posta Doğrulama"
            : "Hesabına Giriş Yap"}
        </h1>
        <p className="mt-1.5 text-xs text-gray-400">
          {mode === "GOOGLE_NICKNAME"
            ? `${pendingGoogleUser?.email} seçildi. Şimdi profilinde görünecek nickname'i belirle.`
            : "Hesabın site ve masaüstü uygulamasında ortaktır. Paylaşım yapmak, yorumlamak veya sohbet etmek için giriş yap ya da kayıt ol."}
        </p>

        {(mode === "LOGIN" || mode === "REGISTER") && (
          <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#0F1115] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setMode("LOGIN");
                setError(null);
                setLegalError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                mode === "LOGIN"
                  ? "bg-indigo-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Giriş Yap</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("REGISTER");
                setError(null);
                setAcceptedTerms(false);
                setAcceptedPrivacy(false);
                setLegalError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                mode === "REGISTER"
                  ? "bg-indigo-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Kayıt Ol</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {(mode === "LOGIN" || mode === "REGISTER" || mode === "FORGOT") && (
            <>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  E-posta
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@mail.com"
                  className="w-full rounded-xl border border-white/15 bg-[#0F1115] px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {mode !== "FORGOT" && <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  Şifre
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={mode === "REGISTER" ? 8 : undefined}
                  placeholder="Şifreni gir (en az 8 karakter)"
                  className="w-full rounded-xl border border-white/15 bg-[#0F1115] px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>}
            </>
          )}

          {mode === "REGISTER" && passwordRules.some((rule) => !rule.valid) && (
            <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-white/10 bg-[#0F1115] p-3">
              {passwordRules.filter((rule) => !rule.valid).map((rule) => (
                <div key={rule.label} className="flex items-center gap-2 text-[11px] text-gray-500">
                <X className="h-3.5 w-3.5" />
                  <span>{rule.label}</span>
                </div>
              ))}
            </div>
          )}

          {mode === "VERIFY" && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  E-postana gelen 6 haneli kod
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-white/15 bg-[#0F1115] px-4 py-3 text-center text-lg tracking-[0.35em] text-white placeholder-gray-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              {verificationPurpose === "password-reset" && (
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Yeni şifre</label>
                  <input
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="En az 8 karakter"
                    className="w-full rounded-xl border border-white/15 bg-[#0F1115] px-4 py-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {(mode === "REGISTER" || mode === "GOOGLE_NICKNAME") && (
            <div>
              <label className="block text-[11px] text-gray-400 mb-1">
                Görünecek Nickname
              </label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  setError(null);
                }}
                placeholder={NICKNAME_PLACEHOLDERS[placeholderIndex]}
                className="w-full rounded-xl border border-white/15 bg-[#0F1115] px-4 py-3 text-sm text-white placeholder-gray-400/80 transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <div className={`mt-1 flex justify-end text-[10px] ${nicknameErrors.length ? "text-rose-300" : "text-gray-500"}`}>
                <span>{nicknameLength}/20</span>
              </div>
              {nicknameErrors.length > 0 && (
                <div className="mt-2 space-y-1" aria-live="polite">
                  {nicknameErrors.map((nicknameError) => (
                    <div key={nicknameError} className="flex items-center gap-2 text-[10px] text-rose-300">
                      <X className="h-3 w-3" />
                      <span>{nicknameError}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-2 text-[10px] leading-relaxed text-gray-400">
                Gerçek isminizi kullanmamanız önerilir.
              </p>
            </div>
          )}

          {(mode === "REGISTER" || mode === "GOOGLE_NICKNAME") && (
            <section className="space-y-3 rounded-xl border border-white/10 bg-[#0F1115] p-3.5">
              <p className="text-[11px] leading-relaxed text-gray-300">
                Hesap oluşturmadan önce kullanım koşullarını ve gizlilik bildirimini inceleyip kabul etmelisin.
              </p>
              <div className="flex items-center justify-between gap-3">
                <label className="flex min-w-0 items-center gap-2 text-[11px] text-gray-300">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => {
                      setAcceptedTerms(event.target.checked);
                      setLegalError(null);
                    }}
                    className="h-4 w-4 shrink-0 accent-indigo-500"
                  />
                  <span>Kullanım koşullarını kabul ediyorum</span>
                </label>
                <button
                  type="button"
                  onClick={() => setActiveLegalDocument("terms")}
                  className="shrink-0 text-[11px] font-medium text-indigo-300 hover:text-indigo-200"
                >
                  Oku
                </button>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="flex min-w-0 items-center gap-2 text-[11px] text-gray-300">
                  <input
                    type="checkbox"
                    checked={acceptedPrivacy}
                    onChange={(event) => {
                      setAcceptedPrivacy(event.target.checked);
                      setLegalError(null);
                    }}
                    className="h-4 w-4 shrink-0 accent-indigo-500"
                  />
                  <span>Gizlilik bildirimini kabul ediyorum</span>
                </label>
                <button
                  type="button"
                  onClick={() => setActiveLegalDocument("privacy")}
                  className="shrink-0 text-[11px] font-medium text-indigo-300 hover:text-indigo-200"
                >
                  Oku
                </button>
              </div>
              {legalError && (
                <p className="text-[10px] text-rose-300" role="alert">
                  {legalError}
                </p>
              )}
            </section>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            <span>
              {mode === "FORGOT"
                ? "Sıfırlama Kodu Gönder"
                : mode === "VERIFY"
                ? verificationPurpose === "password-reset"
                  ? "Şifreyi Değiştir"
                  : "Hesabı Doğrula"
                : mode === "REGISTER"
                ? "Kayıt Ol ve İçeri Gir"
                : mode === "GOOGLE_NICKNAME"
                ? "Nickname ile Tamamla"
                : "Giriş Yap"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {mode === "VERIFY" && (
          <button
            type="button"
            onClick={() => {
              setMode("LOGIN");
              setVerificationCode("");
              setError(null);
            }}
            className="mt-3 w-full text-center text-xs text-gray-400 hover:text-white"
          >
            Giriş ekranına dön
          </button>
        )}

        {mode === "LOGIN" && (
          <button
            type="button"
            onClick={() => {
              setMode("FORGOT");
              setError(null);
            }}
            className="mt-3 w-full text-center text-xs text-indigo-300 hover:text-indigo-200"
          >
            Şifremi unuttum
          </button>
        )}

        {mode !== "GOOGLE_NICKNAME" && mode !== "VERIFY" && mode !== "FORGOT" && (
          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={handleGoogleRedirectLogin}
              disabled={isGoogleLoading}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white px-4 py-2.5 text-xs font-semibold text-gray-900 shadow transition hover:bg-gray-100 disabled:cursor-wait disabled:opacity-70"
            >
              <GoogleGIcon className="h-4 w-4" />
              <span>{isGoogleLoading ? "Google Açılıyor..." : "Google ile Giriş Yap"}</span>
            </button>

            <button
              type="button"
              onClick={enterAsGuest}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs text-gray-400 transition hover:text-white"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Misafir Olarak Okumaya Devam Et</span>
            </button>
            {isDesktopApp && (
              <button
                type="button"
                onClick={() => setShowDesktopLoginConfirm(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/25 bg-indigo-400/10 px-4 py-2.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-400/20"
              >
                <LogIn className="h-4 w-4" />
                <span>Site üzerinden kayıt ol / giriş yap</span>
              </button>
            )}
          </div>
        )}
      </div>
      {showDesktopLoginConfirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="desktop-login-title"
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#151821] p-5 text-white shadow-2xl"
          >
            <h2 id="desktop-login-title" className="text-base font-semibold">
              Site üzerinden giriş
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-400">
              Tarayıcıda giriş yaptıktan sonra hesabın masaüstü uygulamasına aktarılacak. Site uygulamanın içine açılmaz.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDesktopLoginConfirm(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDesktopLoginConfirm(false);
                  window.open(DESKTOP_LOGIN_URL, "_blank", "noopener,noreferrer");
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
              >
                Siteyi aç
              </button>
            </div>
          </div>
        </div>
      )}
      {activeLegalDocument && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-document-title"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#151821] text-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-white/10 p-5">
              <div>
                <h2 id="legal-document-title" className="text-base font-semibold">
                  {activeLegalDocument === "terms"
                    ? "Versetone Kullanım Koşulları"
                    : "Versetone Gizlilik Bildirimi"}
                </h2>
                <p className="mt-1 text-[10px] text-gray-500">
                  Belge sürümü {LEGAL_DOCUMENT_VERSION}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveLegalDocument(null)}
                aria-label="Belgeyi kapat"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="max-h-[60vh] space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-gray-300">
              {activeLegalDocument === "terms" ? (
                <>
                  <p>
                    Versetone hesabı oluşturarak bu koşullara uymayı kabul edersin.
                    Hesap bilgilerinin doğru ve sana ait olmasından, parolanı
                    korumaktan ve hesabındaki işlemlerden sen sorumlusun.
                  </p>
                  <p>
                    Başkalarını taciz etmek, tehdit etmek, taklit etmek; hukuka
                    aykırı, zararlı veya başkalarının haklarını ihlal eden içerik
                    paylaşmak yasaktır. Paylaştığın içerik üzerindeki hakların
                    sende kalır; içeriği hizmet içinde göstermek ve dağıtmak için
                    Versetone&apos;a gerekli kullanım iznini verirsin.
                  </p>
                  <p>
                    Herkese açık paylaşımlar diğer kullanıcılar tarafından
                    görülebilir. Özel sohbet ve topluluk içerikleri, ilgili
                    konuşmanın veya odanın katılımcılarına görünür. Kuralları
                    ihlal eden hesaplar kısıtlanabilir veya kapatılabilir.
                  </p>
                  <p>
                    Hizmetin güvenli ve çalışır kalması için özellikler
                    değiştirilebilir. Hesabını ayarlardan silebilir veya destek
                    ekibiyle iletişime geçebilirsin.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Hesap için e-posta adresin, nickname&apos;in ve profil bilgilerin;
                    giriş, hesap güvenliği ve hizmetin çalışması amacıyla
                    işlenir. Paylaştığın gönderiler, sohbetler ve ayarlar bu
                    özellikleri sunmak için Versetone sunucularında saklanabilir.
                  </p>
                  <p>
                    Herkese açık içerikler herkesçe görülebilir; özel sohbetler
                    konuşma katılımcılarına, topluluk içerikleri ise ilgili
                    üyelerine gösterilir. Parolanı kimseyle paylaşma.
                  </p>
                  <p>
                    Windows uygulamasında oturum açtığında, hesabına ait ve
                    sunucudan erişilebilen verilerin bir kopyası bu bilgisayarda
                    işletim sistemi şifrelemesiyle korunarak saklanır. Bu kopya
                    yalnızca bu Windows hesabında kullanılabilir; parola yedeğe
                    dahil edilmez.
                  </p>
                  <p>
                    Hesabını silebilir veya gizlilikle ilgili isteklerini destek
                    ekibine iletebilirsin. Hizmetin çalışması için gereken
                    güvenlik ve yasal kayıtlar, silme isteğinden sonra da
                    zorunlu süre boyunca tutulabilir.
                  </p>
                </>
              )}
            </div>
            <footer className="flex justify-end border-t border-white/10 p-4">
              <button
                type="button"
                onClick={() => setActiveLegalDocument(null)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Kapat
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
