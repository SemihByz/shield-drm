"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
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
import type { DeliveryInfo } from "@/types";

export default function CustomerDeliveryPortalPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";

  const [info, setInfo] = useState<DeliveryInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .getDeliveryInfo(token)
      .then(setInfo)
      .catch((err) => {
        setError(
          err instanceof ApiError
            ? err.detail
            : "Teslimat bilgileri yüklenemedi."
        );
      })
      .finally(() => setLoading(false));
  }, [token]);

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
        `Dosya indirildi (${filename})${
          forensicRef ? ` • Adli Referans: ${forensicRef}` : ""
        }`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "PDF indirilirken bir hata oluştu."
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#0b1120]/80 backdrop-blur">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-semibold text-white">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <span>ShieldDRM Güvenli Teslimat Portalı</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-full">
            <Lock className="w-3 h-3" />
            Doğrulanmış Bağlantı
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl">
          {loading ? (
            <div className="p-12 rounded-2xl bg-[#0f1629] border border-slate-800 flex flex-col items-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
              <p className="text-sm">Teslimat bağlantısı doğrulanıyor...</p>
            </div>
          ) : error && !info ? (
            <div className="p-8 rounded-2xl bg-[#0f1629] border border-rose-500/30 text-center space-y-3">
              <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
              <h1 className="text-lg font-semibold text-white">
                Teslimata Erişilemiyor
              </h1>
              <p className="text-sm text-rose-300">{error}</p>
            </div>
          ) : info ? (
            <div className="p-8 rounded-2xl bg-[#0f1629] border border-slate-800 shadow-2xl space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
                <div>
                  <p className="text-xs text-slate-400">
                    Sayın <strong className="text-white">{info.customer_name}</strong> ({info.customer_email})
                  </p>
                  <h1 className="text-2xl font-bold text-white mt-1">
                    {info.product_name}
                  </h1>
                  {info.product_description && (
                    <p className="text-sm text-slate-400 mt-1">
                      {info.product_description}
                    </p>
                  )}
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    info.status === "active"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                  }`}
                >
                  {info.status === "active" ? "LİSANS AKTİF" : info.status.toUpperCase()}
                </span>
              </div>

              {/* License Key Box */}
              <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                    Lisans Anahtarınız
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Laptop className="w-3.5 h-3.5 text-sky-400" />
                    Cihaz: {info.active_devices} / {info.max_devices}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <code className="font-mono text-lg sm:text-xl font-bold text-emerald-400 tracking-wide break-all">
                    {info.license_key}
                  </code>
                  <button
                    type="button"
                    onClick={copyLicenseKey}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Kopyalandı
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopyala
                      </>
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                  {error}
                </div>
              )}

              {downloadSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                  {downloadSuccess}
                </div>
              )}

              {/* Download CTA */}
              <div className="space-y-3">
                {info.has_pdf ? (
                  <button
                    type="button"
                    disabled={downloading || info.status !== "active"}
                    onClick={handleDownload}
                    className="w-full py-3.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    {downloading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Filigranlı PDF Dosyasını İndir
                    {info.original_filename ? ` (${info.original_filename})` : ""}
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
                    <FileText className="w-4 h-4 shrink-0" />
                    Satıcı bu ürün için henüz bir PDF dosyası yüklememiş.
                  </div>
                )}

                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  Güvenlik bildirimi: İndirilen PDF kopyası adınıza, e-posta adresinize ve
                  lisans kodunuza özel görünür ve şifreli adli bilişim (forensic)
                  filigranı ile damgalanır.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
