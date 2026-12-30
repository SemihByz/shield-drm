"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Globe,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, ApiError, setToken } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, toggleLang } = useI18n();

  const initialMode =
    searchParams.get("mode") === "register" ? "register" : "login";
  const selectedPlan = searchParams.get("plan");

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("mode") === "register") {
      setMode("register");
    }
  }, [searchParams]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "register") {
        await api.register({ email, password, full_name: fullName });
      }
      const { access_token } = await api.login({ email, password });
      setToken(access_token);
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError(
          lang === "tr"
            ? "Sunucuya bağlanılamadı. Canlı sunucu uyanıyorsa birkaç saniye sonra tekrar deneyin."
            : "Could not reach server. If the cloud server is waking up, retry in a few seconds."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setDemoLoading(true);
    try {
      const { access_token } = await api.demoLogin();
      setToken(access_token);
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "Demo oturumu başlatılamadı. Sunucu uyanıyor olabilir, lütfen tekrar deneyin."
          : "Could not start demo session. Server may be waking up, please retry."
      );
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#132A20] flex flex-col">
      <header className="max-w-5xl w-full mx-auto px-6 h-16 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#455E53] hover:text-[#0F3D2E]"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === "tr" ? "Ana Sayfaya Dön" : "Back to Home"}
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle compact lang={lang} />
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4E1D8] bg-white text-xs font-semibold text-[#0F3D2E]"
          >
            <Globe className="w-3.5 h-3.5 text-[#2D7A5E]" />
            {lang.toUpperCase()}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-5">
          {/* Main Auth Card */}
          <div className="bg-white border border-[#DCE5DE] rounded-2xl p-8 shadow-[0_18px_50px_-24px_rgba(15,61,46,0.16)]">
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-9 h-9 rounded-lg bg-[#0F3D2E] text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-semibold text-base text-[#0F3D2E] leading-tight">
                  ShieldDRM
                </h1>
                <p className="text-xs text-[#597367]">
                  {lang === "tr"
                    ? "İçerik Üretici Koruma Paneli"
                    : "Creator Protection Workspace"}
                </p>
              </div>
            </div>

            {selectedPlan && mode === "register" && (
              <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-[#EEF6F0] border border-[#CFE2D5] text-xs text-[#1B4D3A] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === "tr"
                    ? `Seçilen plan: ${selectedPlan.toUpperCase()} — Ücretsiz hesap oluşturup hemen başlayın.`
                    : `Selected plan: ${selectedPlan.toUpperCase()} — Create your account to start immediately.`}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F3F7F4] rounded-xl mb-6 border border-[#E2ECE5]">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === "login"
                    ? "bg-white text-[#0F3D2E] shadow-sm"
                    : "text-[#577064] hover:text-[#0F3D2E]"
                }`}
              >
                {lang === "tr" ? "Oturum Aç" : "Sign In"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === "register"
                    ? "bg-white text-[#0F3D2E] shadow-sm"
                    : "text-[#577064] hover:text-[#0F3D2E]"
                }`}
              >
                {lang === "tr" ? "Hesap Aç" : "Create Account"}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-medium text-[#466155] mb-1.5">
                    {lang === "tr"
                      ? "Ad Soyad / Stüdyo Adı"
                      : "Full Name / Studio Name"}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={
                      lang === "tr" ? "Örn: Ahmet Yılmaz" : "e.g. Alex Rivera"
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CEDCD2] text-[#132A20] text-sm focus:outline-none focus:border-[#0F3D2E]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#466155] mb-1.5">
                  {lang === "tr" ? "E-posta Adresi" : "Email Address"}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@alanadiniz.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CEDCD2] text-[#132A20] text-sm focus:outline-none focus:border-[#0F3D2E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#466155] mb-1.5">
                  {lang === "tr" ? "Parola" : "Password"}{" "}
                  {mode === "register" &&
                    (lang === "tr" ? "(En az 8 karakter)" : "(Min 8 characters)")}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CEDCD2] text-[#132A20] text-sm focus:outline-none focus:border-[#0F3D2E]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === "login"
                  ? lang === "tr"
                    ? "Panele Giriş Yap"
                    : "Sign In to Workspace"
                  : lang === "tr"
                  ? "Ücretsiz Hesap Oluştur"
                  : "Create Free Account"}
              </button>
            </form>
          </div>

          {/* One-Click Live Demo Card */}
          <div className="rounded-2xl border border-[#CBE0D2] bg-[#F2F8F4] p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#0F3D2E]">
                {lang === "tr"
                  ? "Hesap açmadan hemen incelemek ister misiniz?"
                  : "Want to explore instantly without signing up?"}
              </p>
              <p className="text-xs text-[#4C685B] mt-0.5">
                {lang === "tr"
                  ? "İçinde örnek PDF, lisanslar ve sızıntı testi hazır demo hesabına tek tıkla girin."
                  : "Enter a pre-loaded workspace with sample PDFs, licenses, and leak tests."}
              </p>
            </div>
            <button
              type="button"
              disabled={demoLoading}
              onClick={handleDemoLogin}
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-60 text-white text-xs font-semibold transition-colors"
            >
              {demoLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              {lang === "tr" ? "Demo Giriş" : "Demo Login"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFBF9] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F3D2E]" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
