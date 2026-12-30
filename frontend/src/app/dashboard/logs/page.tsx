"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  ChevronDown,
  FileSearch,
  Fingerprint,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { DownloadLog, ForensicInspectResponse, Product } from "@/types";

export default function LogsAndInspectorPage() {
  const { lang } = useI18n();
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
  const [showTechDetails, setShowTechDetails] = useState(false);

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
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "PDF analiz edilemedi."
          : "Could not inspect PDF."
      );
    } finally {
      setInspecting(false);
    }
  }

  async function handleRevokeFromInspector(licenseId: string) {
    const msg =
      lang === "tr"
        ? "Tespit edilen bu müşterinin erişimini hemen kapatmak istiyor musunuz?"
        : "Immediately revoke this detected customer's access?";
    if (!confirm(msg)) return;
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
      setRevokeNotice(
        lang === "tr"
          ? "Müşterinin erişimi başarıyla kapatıldı."
          : "Customer access has been revoked."
      );
    } catch (err) {
      setInspectError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "Erişim kapatılamadı."
          : "Could not revoke access."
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
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F3D2E] tracking-tight">
          {lang === "tr"
            ? "Sızıntı Kontrolü & İndirme Kayıtları"
            : "Leak Inspector & Download History"}
        </h1>
        <p className="text-sm text-[#546F62] mt-1">
          {lang === "tr"
            ? "İnternette veya Telegram/forumlarda bulduğunuz şüpheli bir PDF'i aşağıya yükleyin; kimin indirdiğini saniyeler içinde tespit edip erişimini kapatın."
            : "Upload any suspected leaked PDF below to identify which buyer downloaded it and revoke access immediately."}
        </p>
      </div>

      {/* Leak Inspector Card */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2ECE5] space-y-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-semibold text-[#0F3D2E] flex items-center gap-2 text-base">
              <FileSearch className="w-5 h-5 text-[#1E7A56]" />
              {lang === "tr"
                ? "Sızdırılan PDF Kaynak Tespit Aracı"
                : "Leaked PDF Source Finder"}
            </h2>
            <div className="flex flex-wrap gap-2 text-[11px] text-[#3B594B]">
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEF6F0]">
                ✓ {lang === "tr" ? "Görünür yazı kesilse bile bulur" : "Works even if footer cropped"}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEF6F0]">
                ✓ {lang === "tr" ? "PDF üst verisi silinse bile bulur" : "Works even if metadata wiped"}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EEF6F0]">
                ✓ {lang === "tr" ? "Tek tıkla erişim iptali" : "One-click revocation"}
              </span>
            </div>
          </div>
        </div>

        {/* Upload Dropzone */}
        <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-[#C7DACA] bg-[#F8FBF9] hover:bg-[#F0F7F2] p-8 text-center transition-colors">
          {inspecting ? (
            <Loader2 className="w-8 h-8 animate-spin text-[#0F3D2E] mx-auto mb-2.5" />
          ) : (
            <Upload className="w-8 h-8 text-[#0F3D2E] mx-auto mb-2.5" />
          )}
          <p className="text-sm font-semibold text-[#0F3D2E]">
            {inspecting
              ? lang === "tr"
                ? "PDF üzerindeki görünmez izler taranıyor..."
                : "Scanning hidden traces inside PDF..."
              : lang === "tr"
              ? "Şüpheli PDF dosyasını seçin veya buraya bırakın"
              : "Click to select or drop a suspected PDF file"}
          </p>
          <p className="text-xs text-[#61786C] mt-1">
            {lang === "tr"
              ? "Yalnızca kendi hesabınıza ait korumalı ürünlerin alıcı bilgisi çözümlenir."
              : "Only buyers belonging to your own products are decoded."}
          </p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleInspectFile(e.target.files?.[0])}
          />
        </label>

        {inspectError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {inspectError}
          </div>
        )}

        {revokeNotice && (
          <div className="p-3 rounded-xl bg-[#EBF7EF] border border-[#BFE2CB] text-[#0F3D2E] text-xs">
            {revokeNotice}
          </div>
        )}

        {/* Inspection Result */}
        {inspectResult && (
          <div
            className={`p-5 rounded-2xl border space-y-4 ${
              inspectResult.detected
                ? "bg-[#F3FAF5] border-[#B9DBC4]"
                : "bg-[#FAFBF9] border-[#DCE5DE]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {inspectResult.detected ? (
                  <div className="w-9 h-9 rounded-xl bg-[#0F3D2E] text-white flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-[#0F3D2E]">
                    {inspectResult.detected
                      ? lang === "tr"
                        ? "Kaynak Başarıyla Tespit Edildi!"
                        : "Leak Source Identified!"
                      : lang === "tr"
                      ? "Koruma İzi Bulunamadı"
                      : "No Protection Trace Found"}
                  </p>
                  <p className="text-xs text-[#546F62]">
                    {inspectResult.detected && inspectResult.metadata_stripped
                      ? lang === "tr"
                        ? "Dosya üst verileri silinmiş, ancak sayfa içi görünmez katmandan alıcı kurtarıldı."
                        : "Metadata was stripped, but buyer was recovered from invisible page layer."
                      : inspectResult.message}
                  </p>
                </div>
              </div>

              {canRevoke && matchedLicenseId && (
                <button
                  type="button"
                  disabled={revoking}
                  onClick={() => handleRevokeFromInspector(matchedLicenseId)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {revoking ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Ban className="w-3.5 h-3.5" />
                  )}
                  {lang === "tr"
                    ? "Bu Erişimi Hemen Kapat"
                    : "Revoke This Access"}
                </button>
              )}
            </div>

            {inspectResult.payload && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white border border-[#DCE8E0]">
                  <span className="text-[#61786C] block">
                    {lang === "tr" ? "Alıcı Adı" : "Buyer Name"}
                  </span>
                  <strong className="text-sm text-[#0F3D2E]">
                    {inspectResult.payload.customer_name || "—"}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#DCE8E0]">
                  <span className="text-[#61786C] block">
                    {lang === "tr" ? "E-posta" : "Email"}
                  </span>
                  <strong className="text-sm text-[#132A20]">
                    {inspectResult.payload.customer_email || "—"}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#DCE8E0]">
                  <span className="text-[#61786C] block">
                    {lang === "tr" ? "Erişim Kodu" : "Access Code"}
                  </span>
                  <strong className="font-mono text-sm text-[#1E7A56]">
                    {inspectResult.payload.license_key || "—"}
                  </strong>
                </div>
                {inspectResult.payload.product_name && (
                  <div className="p-3 rounded-xl bg-white border border-[#DCE8E0]">
                    <span className="text-[#61786C] block">
                      {lang === "tr" ? "Ürün" : "Product"}
                    </span>
                    <strong className="text-[#132A20]">
                      {inspectResult.payload.product_name}
                    </strong>
                  </div>
                )}
                <div className="p-3 rounded-xl bg-white border border-[#DCE8E0]">
                  <span className="text-[#61786C] block">
                    {lang === "tr" ? "İndirme IP Adresi" : "Download IP"}
                  </span>
                  <strong className="font-mono text-[#132A20]">
                    {inspectResult.payload.ip_address || "—"}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#DCE8E0]">
                  <span className="text-[#61786C] block">
                    {lang === "tr" ? "İndirme Tarihi" : "Downloaded At"}
                  </span>
                  <strong className="text-[#132A20]">
                    {inspectResult.payload.downloaded_at
                      ? new Date(inspectResult.payload.downloaded_at).toLocaleString(
                          lang === "tr" ? "tr-TR" : "en-US"
                        )
                      : "—"}
                  </strong>
                </div>
              </div>
            )}

            {/* Collapsible Technical Verification Details */}
            {inspectResult.detected && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowTechDetails((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#466355] hover:text-[#0F3D2E]"
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  {lang === "tr"
                    ? "Teknik doğrulama katmanlarını göster"
                    : "Show technical verification layers"}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      showTechDetails ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showTechDetails && (
                  <div className="mt-2.5 p-3.5 rounded-xl bg-white border border-[#DCE8E0] flex flex-wrap gap-2 text-[11px]">
                    <span
                      className={`px-2.5 py-1 rounded-full ${
                        inspectResult.layer1_metadata_present
                          ? "bg-[#E6F5EC] text-[#0F3D2E]"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      Katman 1 (Şifreli Metadata):{" "}
                      {inspectResult.layer1_metadata_present ? "Mevcut" : "Silinmiş"}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full ${
                        inspectResult.layer2_steganography_present
                          ? "bg-[#E6F5EC] text-[#0F3D2E]"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      Katman 2 (Sayfa İçi Gizli İz):{" "}
                      {inspectResult.layer2_steganography_present
                        ? "Doğrulandı"
                        : "Yok"}
                    </span>
                    {matchedLicenseStatus && (
                      <span className="px-2.5 py-1 rounded-full bg-[#F4F8F5] text-[#0F3D2E] font-semibold">
                        Durum: {matchedLicenseStatus.toUpperCase()}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Download Audit History Table */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2ECE5] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-[#0F3D2E]">
              {lang === "tr"
                ? "İndirme Denetim Geçmişi"
                : "Download Audit History"}{" "}
              ({logs.length})
            </h2>
            <p className="text-xs text-[#61786C]">
              {lang === "tr"
                ? "Her filigranlı PDF indirmesi tarih, IP ve benzersiz referans koduyla burada kaydedilir."
                : "Every watermarked PDF download is logged with date, IP, and unique reference."}
            </p>
          </div>

          <select
            value={filterProductId}
            onChange={(e) => setFilterProductId(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#CEDCD2] text-xs text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
          >
            <option value="">
              {lang === "tr" ? "Tüm Ürünler" : "All Products"}
            </option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="text-sm text-[#5B7468]">
            {lang === "tr" ? "Yükleniyor..." : "Loading..."}
          </p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-[#61786C]">
            {lang === "tr"
              ? "Henüz indirme kaydı oluşmadı."
              : "No downloads recorded yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6EEE8] text-[#5B7468]">
                  <th className="py-2.5 pr-4 font-semibold">
                    {lang === "tr" ? "Tarih" : "Date"}
                  </th>
                  <th className="py-2.5 pr-4 font-semibold">
                    {lang === "tr" ? "IP Adresi" : "IP Address"}
                  </th>
                  <th className="py-2.5 pr-4 font-semibold">
                    {lang === "tr" ? "Kopya Referansı" : "Copy Reference"}
                  </th>
                  <th className="py-2.5 font-semibold">
                    {lang === "tr" ? "Tarayıcı / Cihaz" : "Browser / Device"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5F1]">
                {logs.map((log) => (
                  <tr key={log.id} className="text-[#274035]">
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {new Date(log.downloaded_at).toLocaleString(
                        lang === "tr" ? "tr-TR" : "en-US"
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#0F3D2E]">
                      {log.ip_address}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#1E7A56]">
                      {log.forensic_hash.slice(0, 18)}...
                    </td>
                    <td className="py-3 text-[#61786C] truncate max-w-xs">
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
