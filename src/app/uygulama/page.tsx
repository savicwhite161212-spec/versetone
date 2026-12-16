import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeft,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

export const metadata = {
  title: "Versetone Masaüstü Uygulaması",
  description:
    "Versetone'u Windows masaüstü uygulaması olarak indir. Site özellikleri uygulama penceresinde çalışır ve yeni sürümler otomatik güncellenir.",
};

export default function DesktopAppPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0F1115] px-4 py-10 text-white">
      <section className="w-full max-w-xl space-y-6 rounded-2xl border border-white/10 bg-[#151821] p-6 shadow-2xl sm:p-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-gray-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Versetone&apos;a dön
        </Link>

        <div className="space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-400/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <ShieldCheck className="h-4 w-4" />
            Windows 10/11 · 64-bit
          </span>
          <h1 className="text-3xl font-bold tracking-tight">
            Versetone masaüstünde
          </h1>
          <p className="text-sm leading-6 text-gray-300">
            Tarayıcı adres çubuğu olmadan, kendi uygulama penceresinde açılır.
            Sitedeki hesap, sohbet, topluluk, müzik ve arama özellikleri aynı
            hesabınla kullanılabilir.
          </p>
        </div>

        <a
          href="https://github.com/savicwhite161212-spec/versetone/releases/latest/download/Versetone-Setup-x64.exe"
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
        >
          <ArrowDownToLine className="h-4 w-4" />
          Windows uygulamasını indir
        </a>

        <a
          href="versetone://open"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-gray-200 transition hover:bg-white/10"
        >
          <ExternalLink className="h-4 w-4" />
          Uygulamayı Aç
        </a>

        <div className="flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <p className="text-xs leading-5 text-gray-300">
            Bir kez kur. Site güncellemeleri sunucudan gelir; masaüstü uygulama
            güncellemeleri indirilir ve kurulum için uygulama içinden onay
            istenir.
          </p>
        </div>
      </section>
    </main>
  );
}
