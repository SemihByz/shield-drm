"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  FileSearch,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { DownloadLog, ForensicInspectResponse, Product } from "@/types";

export default function LogsAndInspectorPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [filterProductId, setFilterProductId] = useState("");
  const [logs, setLogs] = useState<DownloadLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] =
    useState<ForensicInspectResponse | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeNotice, setRevokeNotice] = useState<string | null>(null);

  useEffect(() => {
    api.listProducts().then(setProducts).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .listDownloadLogs(filterProductId || undefined)
      .then(setLogs)
      .finally(() => setLoading(false));
  }, [filterProductId]);

  async function handleInspectFile(file: File | undefined) {
    if (!file) return;
    setInspectError(null);
    setInspectResult(null);
    setRevokeNotice(null);
    setInspecting(true);
    try {
      const res = await api.inspectLeakedPdf(file);
      setInspectResult(res);
    } catch (err) {
      setInspectError(
        err instanceof ApiError ? err.detail : "PDF analiz edilemedi."
      );
    } finally {
      setInspecting(false);
    }
  }

  async function handleRevokeFromInspector(licenseId: string) {
    if (
      !confirm(
        "Tespit edilen bu lisansı anında iptal (Revoke) etmek istiyor musunuz?"
      )
    ) {
      return;
    }
    setRevoking(true);
    setInspectError(null);
    setRevokeNotice(null);
    try {
      await api.revokeLicense(licenseId);
      setInspectResult((prev) =>
        prev && prev.payload
          ? {
              ...prev,
              payload: { ...prev.payload, license_status: "revoked" },
            }
          : prev
      );
      setRevokeNotice("Lisans başarıyla iptal edildi (REVOKED).");
    } catch (err) {
      setInspectError(
        err instanceof ApiError ? err.detail : "Lisans iptal edilemedi."
      );
    } finally {
      setRevoking(false);
    }
  }

  const matchedLicenseId =
    inspectResult?.payload?.license_id || inspectResult?.stego_license_id || null;
  const matchedLicenseStatus = inspectResult?.payload?.license_status || null;
  const canRevoke =
    Boolean(inspectResult?.detected && inspectResult?.payload?.license_id) &&
    matchedLicenseStatus !== "revoked";

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">
          İndirme Kayıtları & Sızıntı Analizi (Leak Inspector)
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          İndirilen her PDF&apos;in adli bilişim kaydını izleyin ve şüpheli bir
          PDF&apos;i yükleyerek şifreli metadata veya görünmez steganografi
          üzerinden kaynağı tespit edip tek tıkla iptal edin.
        </p>
      </div>

      {/* Leak Inspector */}
      <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-white flex items-center gap-2">
              <FileSearch className="w-5 h-5 text-amber-400" />
              Sızdırılan PDF Analiz Aracı (Invisible Forensic Decoder)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Görünür filigran kesilmiş ve PDF metadata&apos;sı sıfırlanmış
              olsa bile Katman 1 (Fernet Metadata), Katman 2 (Çok Kanallı
              Steganografi) veya görünür filigran fallback üzerinden kaynağı
              tespit eder.
            </p>
          </div>

          <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors">
            {inspecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            Şüpheli PDF Yükle & Çöz
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => handleInspectFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {inspectError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {inspectError}
          </div>
        )}

        {revokeNotice && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
            {revokeNotice}
          </div>
        )}

        {inspectResult && (
          <div
            className={`p-4 rounded-xl border ${
              inspectResult.detected
                ? "bg-emerald-500/10 border-emerald-500/30"
                : "bg-slate-900 border-slate-700"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-sm mb-2">
              <div className="flex items-center gap-2">
                {inspectResult.detected ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-300">
                      Adli Bilişim İzi Tespit Edildi!
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <span className="text-amber-300">{inspectResult.message}</span>
                  </>
                )}
              </div>

              {inspectResult.detected && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`px-2.5 py-0.5 rounded-full border ${
                      inspectResult.layer1_metadata_present
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                        : "bg-rose-500/15 border-rose-500/30 text-rose-300"
                    }`}
                  >
                    Katman 1 (Metadata):{" "}
                    {inspectResult.layer1_metadata_present
                      ? "Mevcut"
                      : "Silinmiş / Sıfırlanmış"}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border ${
                      inspectResult.layer2_steganography_present
                        ? "bg-sky-500/15 border-sky-500/30 text-sky-300"
                        : "bg-slate-800 border-slate-700 text-slate-400"
                    }`}
                  >
                    Katman 2 (Steganografi):{" "}
                    {inspectResult.layer2_steganography_present
                      ? "Tespit Edildi"
                      : "Bulunamadı"}
                  </span>
                  {inspectResult.detection_method ===
                    "visible_watermark_fallback" && (
                    <span className="px-2.5 py-0.5 rounded-full border bg-amber-500/15 border-amber-500/30 text-amber-300">
                      Görünür Filigran Fallback
                    </span>
                  )}
                  {matchedLicenseStatus && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full border font-semibold ${
                        matchedLicenseStatus === "active"
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                          : "bg-rose-500/15 border-rose-500/30 text-rose-300"
                      }`}
                    >
                      Lisans: {matchedLicenseStatus.toUpperCase()}
                    </span>
                  )}
                </div>
              )}
            </div>

            {inspectResult.metadata_stripped && (
              <div className="mb-3 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                {inspectResult.detection_method === "visible_watermark_fallback"
                  ? "Uyarı: Metadata ve görünmez katmanlar temizlenmiş, ancak görünür filigran üzerinden lisans kodu kurtarıldı!"
                  : "Uyarı: Sızdıran kişi PDF metadata'sını temizlemiş, ancak sayfa içi görünmez karakter katmanı (Katman 2 Steganografi) üzerinden lisans ID'si kurtarıldı!"}
              </div>
            )}

            {inspectResult.detected && !inspectResult.payload && (
              <div className="mb-3 p-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 text-xs">
                {inspectResult.message}
              </div>
            )}

            {inspectResult.payload ? (
              <div className="space-y-3 mt-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-950/60">
                    <span className="text-slate-500 block">Alıcı Adı</span>
                    <strong className="text-white">
                      {inspectResult.payload.customer_name || "—"}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/60">
                    <span className="text-slate-500 block">E-posta</span>
                    <strong className="text-white">
                      {inspectResult.payload.customer_email || "—"}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/60">
                    <span className="text-slate-500 block">Lisans Kodu</span>
                    <strong className="font-mono text-emerald-400">
                      {inspectResult.payload.license_key || "—"}
                    </strong>
                  </div>
                  {inspectResult.payload.product_name && (
                    <div className="p-2.5 rounded-lg bg-slate-950/60">
                      <span className="text-slate-500 block">Ürün</span>
                      <strong className="text-slate-200">
                        {inspectResult.payload.product_name}
                      </strong>
                    </div>
                  )}
                  {matchedLicenseId && (
                    <div className="p-2.5 rounded-lg bg-slate-950/60">
                      <span className="text-slate-500 block">
                        Lisans ID (Stego)
                      </span>
                      <strong className="font-mono text-sky-300 break-all">
                        {matchedLicenseId}
                      </strong>
                    </div>
                  )}
                  <div className="p-2.5 rounded-lg bg-slate-950/60">
                    <span className="text-slate-500 block">İndirme IP</span>
                    <strong className="font-mono text-sky-300">
                      {inspectResult.payload.ip_address || "—"}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/60">
                    <span className="text-slate-500 block">İndirme Zamanı</span>
                    <strong className="text-slate-200">
                      {inspectResult.payload.downloaded_at || "—"}
                    </strong>
                  </div>
                </div>

                {canRevoke && matchedLicenseId && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      disabled={revoking}
                      onClick={() => handleRevokeFromInspector(matchedLicenseId)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {revoking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Ban className="w-3.5 h-3.5" />
                      )}
                      Bu Lisansı İptal Et (Revoke)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              inspectResult.stego_license_id && (
                <div className="mt-3 p-2.5 rounded-lg bg-slate-950/60 text-xs">
                  <span className="text-slate-500 block">
                    Kurtarılan Lisans ID (Steganografi)
                  </span>
                  <strong className="font-mono text-sky-300">
                    {inspectResult.stego_license_id}
                  </strong>
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Download Logs Table */}
      <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-white">
            İndirme Denetim Kayıtları ({logs.length})
          </h2>
          <select
            value={filterProductId}
            onChange={(e) => setFilterProductId(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="">Tüm Ürünler</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Yükleniyor...</p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-slate-500">Henüz indirme kaydı yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-4">Tarih</th>
                  <th className="py-2.5 pr-4">IP Adresi</th>
                  <th className="py-2.5 pr-4">Forensic Hash</th>
                  <th className="py-2.5">User-Agent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((log) => (
                  <tr key={log.id} className="text-slate-300">
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {new Date(log.downloaded_at).toLocaleString("tr-TR")}
                    </td>
                    <td className="py-3 pr-4 font-mono text-sky-300">
                      {log.ip_address}
                    </td>
                    <td className="py-3 pr-4 font-mono text-emerald-400">
                      {log.forensic_hash.slice(0, 20)}...
                    </td>
                    <td className="py-3 text-slate-500 truncate max-w-xs">
                      {log.user_agent || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
