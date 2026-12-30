"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";
import type { DeliveryInfo } from "@/types";

function DeliveryPortalInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const { lang } = useI18n();

  const [info, setInfo] = useState<DeliveryInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError(
        lang === "tr"
          ? "Teslimat bağlantısı eksik veya geçersiz."
          : "Delivery link is missing or invalid."
      );
      setLoading(false);
      return;
    }
    api
      .getDeliveryInfo(token)
      .then(setInfo)
      .catch((err) => {
        setError(
          err instanceof ApiError
            ? err.detail
            : lang === "tr"
            ? "Teslimat bilgileri yüklenemedi."
            : "Could not load delivery details."
        );
      })
      .finally(() => setLoading(false));
  }, [token, lang]);

  function copyLicenseKey() {
    if (!info?.license_key) return;
    navigator.clipboard.writeText(info.license_key);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleDownload() {
    if (!token) return;
    setDownloading(true);
    setDownloadSuccess(null);
    setError(null);
    try {
      const { blob, filename, forensicRef } = await api.downloadDeliveryPdf(token);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDownloadSuccess(
        lang === "tr"
          ? `Dosyanız indirildi (${filename})${
              forensicRef ? ` · Kopya Referansı: ${forensicRef}` : ""
            }`
          : `Your copy has been downloaded (${filename})${
              forensicRef ? ` · Copy Ref: ${forensicRef}` : ""
            }`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "PDF indirilirken bir hata oluştu."
          : "Failed to download PDF."
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#132A20] flex flex-col">
      <header className="border-b border-[#DFE8E1] bg-white">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-semibold text-[#0F3D2E]">
            <div className="w-8 h-8 rounded-lg bg-[#0F3D2E] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span>
              {lang === "tr"
                ? "ShieldDRM Güvenli Teslimat"
                : "ShieldDRM Secure Delivery"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compact lang={lang} />
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D5B45] bg-[#EEF6F0] border border-[#CFE2D5] px-3 py-1 rounded-full">
              <Lock className="w-3 h-3" />
              {lang === "tr" ? "Doğrulanmış Bağlantı" : "Verified Link"}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          {loading ? (
            <div className="p-12 rounded-2xl bg-white border border-[#DCE5DE] flex flex-col items-center gap-3 text-[#546F62]">
              <Loader2 className="w-7 h-7 animate-spin text-[#0F3D2E]" />
              <p className="text-sm">
                {lang === "tr"
                  ? "Teslimat bağlantısı doğrulanıyor..."
                  : "Verifying your delivery link..."}
              </p>
            </div>
          ) : error && !info ? (
            <div className="p-8 rounded-2xl bg-white border border-rose-200 text-center space-y-3">
              <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
              <h1 className="text-lg font-semibold text-[#132A20]">
                {lang === "tr"
                  ? "Teslimata Erişilemiyor"
                  : "Delivery Unavailable"}
              </h1>
              <p className="text-sm text-rose-700">{error}</p>
            </div>
          ) : info ? (
            <div className="p-8 rounded-2xl bg-white border border-[#DCE5DE] shadow-[0_20px_50px_-24px_rgba(15,61,46,0.14)] space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EBF0EC] pb-5">
                <div>
                  <p className="text-xs text-[#5B7468]">
                    {lang === "tr" ? "Sayın" : "Prepared for"}{" "}
                    <strong className="text-[#0F3D2E]">{info.customer_name}</strong>{" "}
                    ({info.customer_email})
                  </p>
                  <h1 className="text-2xl font-semibold text-[#0F3D2E] mt-1">
                    {info.product_name}
                  </h1>
                  {info.product_description && (
                    <p className="text-sm text-[#546F62] mt-1">
                      {info.product_description}
                    </p>
                  )}
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    info.status === "active"
                      ? "bg-[#E6F5EC] text-[#0F3D2E] border border-[#C6E4D2]"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  {info.status === "active"
                    ? lang === "tr"
                      ? "ERİŞİM AKTİF"
                      : "ACCESS ACTIVE"
                    : info.status.toUpperCase()}
                </span>
              </div>

              {/* License Key Box */}
              <div className="p-5 rounded-xl bg-[#F4F8F5] border border-[#DCE8E0] space-y-2">
                <div className="flex items-center justify-between text-xs text-[#526D60]">
                  <span className="flex items-center gap-1.5 font-medium">
                    <KeyRound className="w-3.5 h-3.5 text-[#0F3D2E]" />
                    {lang === "tr" ? "Kişisel Erişim Kodunuz" : "Your Personal Access Code"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Laptop className="w-3.5 h-3.5 text-[#2D7A5E]" />
                    {lang === "tr" ? "Cihaz:" : "Devices:"} {info.active_devices} /{" "}
                    {info.max_devices}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <code className="font-mono text-lg sm:text-xl font-bold text-[#0F3D2E] tracking-wide break-all">
                    {info.license_key}
                  </code>
                  <button
                    type="button"
                    onClick={copyLicenseKey}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-[#D4E1D8] hover:bg-[#EAF3ED] text-xs font-medium text-[#0F3D2E] transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#1E7A56]" />
                        {lang === "tr" ? "Kopyalandı" : "Copied"}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        {lang === "tr" ? "Kopyala" : "Copy"}
                      </>
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {error}
                </div>
              )}

              {downloadSuccess && (
                <div className="p-3 rounded-xl bg-[#EBF7EF] border border-[#BFE2CB] text-[#0F3D2E] text-xs">
                  {downloadSuccess}
                </div>
              )}

              <div className="space-y-3">
                {info.has_pdf ? (
                  <button
                    type="button"
                    disabled={downloading || info.status !== "active"}
                    onClick={handleDownload}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    {downloading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    {lang === "tr"
                      ? "Adınıza Özel PDF Dosyasını İndir"
                      : "Download Your Personalized PDF"}
                    {info.original_filename ? ` (${info.original_filename})` : ""}
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                    <FileText className="w-4 h-4 shrink-0" />
                    {lang === "tr"
                      ? "Satıcı bu ürün için henüz bir PDF dosyası yüklememiş."
                      : "The seller has not uploaded a PDF file for this product yet."}
                  </div>
                )}

                <p className="text-[11px] text-[#647D71] text-center leading-relaxed">
                  {lang === "tr"
                    ? "Güvenlik notu: İndirdiğiniz PDF kopyası adınıza özel görünür ve görünmez kişisel iz içerir. Lütfen üçüncü kişilerle paylaşmayın."
                    : "Security notice: Your downloaded PDF copy contains visible and invisible personal traces. Please do not redistribute."}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default function CustomerDeliveryPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFBF9] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F3D2E]" />
        </div>
      }
    >
      <DeliveryPortalInner />
    </Suspense>
  );
}
