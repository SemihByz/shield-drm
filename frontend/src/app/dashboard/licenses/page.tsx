"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Info,
  KeyRound,
  Laptop,
  Link2,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { License, Product } from "@/types";

function EmailStatusBadge({
  status,
  error,
  lang,
}: {
  status: string;
  error: string | null;
  lang: "tr" | "en";
}) {
  if (status === "sent") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#E6F5EC] text-[#0F3D2E]">
        <Mail className="w-3 h-3" />
        {lang === "tr" ? "E-posta Gönderildi" : "Email Sent"}
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800">
        <Mail className="w-3 h-3" />
        {lang === "tr" ? "Gönderiliyor" : "Sending"}
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span
        title={error || "Email error"}
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 cursor-help border border-rose-200"
      >
        <Mail className="w-3 h-3" />
        {lang === "tr" ? "E-posta Gönderilemedi" : "Email Failed"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F1F5F2] text-[#5B7468]">
      <Mail className="w-3 h-3" />
      {lang === "tr" ? "Yalnızca Bağlantı" : "Link Only"}
    </span>
  );
}

export default function LicensesPage() {
  const { lang } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [productId, setProductId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [attachPdf, setAttachPdf] = useState(false);

  const [filterProductId, setFilterProductId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  async function loadData(activeFilter?: string) {
    const productFilter =
      activeFilter !== undefined ? activeFilter : filterProductId;
    try {
      const [prods, lics] = await Promise.all([
        api.listProducts(),
        api.listLicenses(productFilter || undefined),
      ]);
      setProducts(prods);
      setLicenses(lics);
      if (prods.length > 0 && !productId) {
        setProductId(prods[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData(filterProductId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterProductId]);

  async function handleCreateLicense(e: FormEvent) {
    e.preventDefault();
    if (!productId) return;
    setError(null);
    setSubmitting(true);
    try {
      const isoExpires = expiresAt ? new Date(expiresAt).toISOString() : null;
      await api.createLicense({
        product_id: productId,
        customer_name: customerName,
        customer_email: customerEmail,
        expires_at: isoExpires,
        send_email: sendEmail,
        attach_pdf: sendEmail ? attachPdf : false,
      });
      setCustomerName("");
      setCustomerEmail("");
      setExpiresAt("");
      await loadData();
      if (sendEmail) {
        setTimeout(() => loadData(), 2500);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "Erişim oluşturulamadı."
          : "Could not issue access."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendEmail(licenseId: string) {
    setResendingId(licenseId);
    setError(null);
    try {
      await api.resendLicenseEmail(licenseId, attachPdf);
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "E-posta gönderilemedi."
          : "Email could not be sent."
      );
    } finally {
      setResendingId(null);
    }
  }

  async function handleRevoke(licenseId: string) {
    const msg =
      lang === "tr"
        ? "Bu müşterinin erişimini kapatmak (iptal etmek) istiyor musunuz? Yeni PDF indirme ve cihaz aktivasyonu anında engellenir."
        : "Revoke this customer's access? Future PDF downloads and activations will be blocked immediately.";
    if (!confirm(msg)) return;
    await api.revokeLicense(licenseId);
    await loadData();
  }

  async function handleRemoveDevice(licenseId: string, activationId: string) {
    await api.removeActivation(licenseId, activationId);
    await loadData();
  }

  function copyKey(key: string) {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  function copyDeliveryLink(license: License) {
    if (!license.delivery_url) return;
    navigator.clipboard.writeText(license.delivery_url);
    setCopiedLinkId(license.id);
    setTimeout(() => setCopiedLinkId(null), 1500);
  }

  const productMap = new Map(products.map((p) => [p.id, p]));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredLicenses = normalizedQuery
    ? licenses.filter(
        (lic) =>
          lic.license_key.toLowerCase().includes(normalizedQuery) ||
          lic.customer_name.toLowerCase().includes(normalizedQuery) ||
          lic.customer_email.toLowerCase().includes(normalizedQuery)
      )
    : licenses;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F3D2E] tracking-tight">
          {lang === "tr" ? "Müşteriler & Erişim Yönetimi" : "Customers & Access"}
        </h1>
        <p className="text-sm text-[#546F62] mt-1">
          {lang === "tr"
            ? "Müşterilerinize kişiye özel teslimat bağlantısı oluşturun, bağlı cihazlarını izleyin ve gerekirse tek tıkla erişimi kapatın."
            : "Issue personalized delivery links, monitor connected devices, and revoke access in one click."}
        </p>
      </div>

      {/* Helpful Tip */}
      <div className="rounded-2xl border border-[#DCE8E0] bg-[#F5FAF7] p-4 flex items-start gap-3 text-xs text-[#2F5243]">
        <Info className="w-4 h-4 text-[#0F3D2E] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {lang === "tr"
            ? "Her erişim için otomatik olarak güvenli bir teslimat bağlantısı üretilir. İsterseniz bağlantıyı kopyalayıp doğrudan gönderin, isterseniz e-posta kutucuğunu işaretleyerek otomatik mail attırın."
            : "Every access generates a secure one-click delivery link. Copy and share it directly or enable automatic email delivery."}
        </p>
      </div>

      {/* Issue New Access Form */}
      <form
        onSubmit={handleCreateLicense}
        className="p-6 rounded-2xl bg-white border border-[#E2ECE5] space-y-4 shadow-sm"
      >
        <h2 className="font-semibold text-[#0F3D2E] flex items-center gap-2 text-base">
          <KeyRound className="w-4 h-4 text-[#1E7A56]" />
          {lang === "tr" ? "Yeni Müşteri Erişimi Oluştur" : "Grant New Customer Access"}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#466155] mb-1">
              {lang === "tr" ? "Ürün Seçin" : "Select Product"}
            </label>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full h-[38px] px-3 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] truncate focus:outline-none focus:border-[#0F3D2E]"
            >
              {products.length === 0 && (
                <option value="">
                  {lang === "tr" ? "Önce ürün eklemelisiniz" : "Create a product first"}
                </option>
              )}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Max {p.max_devices})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#466155] mb-1">
              {lang === "tr" ? "Müşteri Adı Soyadı" : "Customer Name"}
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={lang === "tr" ? "Örn: Zeynep Kaya" : "e.g. Jane Doe"}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#466155] mb-1">
              {lang === "tr" ? "Müşteri E-postası" : "Customer Email"}
            </label>
            <input
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="zeynep@ornek.com"
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#466155] mb-1">
              {lang === "tr" ? "Bitiş Tarihi (Opsiyonel)" : "Expiry Date (Optional)"}
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#425D51]">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="rounded border-[#BDD0C3] text-[#0F3D2E] focus:ring-[#0F3D2E]"
            />
            <span>
              {lang === "tr"
                ? "Müşteriye e-posta ile otomatik gönder"
                : "Automatically email the delivery link"}
            </span>
          </label>

          <label
            className={`inline-flex items-center gap-2 select-none ${
              sendEmail ? "cursor-pointer" : "opacity-45 cursor-not-allowed"
            }`}
          >
            <input
              type="checkbox"
              disabled={!sendEmail}
              checked={attachPdf}
              onChange={(e) => setAttachPdf(e.target.checked)}
              className="rounded border-[#BDD0C3] text-[#0F3D2E] focus:ring-[#0F3D2E]"
            />
            <span>
              {lang === "tr"
                ? "Filigranlı PDF'i e-postaya ek olarak koy"
                : "Attach watermarked PDF to email"}
            </span>
          </label>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || products.length === 0}
          className="px-5 py-2.5 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-50 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {lang === "tr"
            ? "Erişim & Teslimat Bağlantısı Oluştur"
            : "Create Access & Delivery Link"}
        </button>
      </form>

      {/* Filter & List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-[#0F3D2E]">
            {lang === "tr" ? "Müşteri Erişimleri" : "Issued Accesses"} (
            {filteredLicenses.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6D8579] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === "tr"
                    ? "Müşteri, e-posta veya kod ara..."
                    : "Search buyer, email, or code..."
                }
                className="w-56 pl-8 pr-3 py-1.5 rounded-xl bg-white border border-[#CEDCD2] text-xs text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
              />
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

            <button
              type="button"
              onClick={() => loadData()}
              className="text-xs text-[#455E53] hover:text-[#0F3D2E] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#CEDCD2]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {lang === "tr" ? "Yenile" : "Refresh"}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[#5B7468]">
            {lang === "tr" ? "Yükleniyor..." : "Loading..."}
          </p>
        ) : filteredLicenses.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#FAFDFB] border border-[#E2ECE5] text-center text-sm text-[#61786C]">
            {licenses.length === 0
              ? lang === "tr"
                ? "Henüz müşteri erişimi oluşturulmadı."
                : "No buyer accesses issued yet."
              : lang === "tr"
              ? "Arama kriterine uygun kayıt bulunamadı."
              : "No matching accesses found."}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredLicenses.map((lic) => {
              const product = productMap.get(lic.product_id);
              return (
                <div
                  key={lic.id}
                  className="p-6 rounded-2xl bg-white border border-[#E2ECE5] space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-base text-[#0F3D2E]">
                          {lic.customer_name}
                        </span>
                        <span className="text-xs text-[#5B7468]">
                          ({lic.customer_email})
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            lic.status === "active"
                              ? "bg-[#E6F5EC] text-[#0F3D2E]"
                              : lic.status === "expired"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {lic.status === "active"
                            ? lang === "tr"
                              ? "AKTİF"
                              : "ACTIVE"
                            : lic.status === "expired"
                            ? lang === "tr"
                              ? "SÜRESİ DOLDU"
                              : "EXPIRED"
                            : lang === "tr"
                            ? "İPTAL EDİLDİ"
                            : "REVOKED"}
                        </span>
                        <EmailStatusBadge
                          status={lic.email_status}
                          error={lic.email_error}
                          lang={lang}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#546F62]">
                        <span>
                          {lang === "tr" ? "Ürün:" : "Product:"}{" "}
                          <strong className="text-[#132A20]">
                            {product?.name || lic.product_id}
                          </strong>
                        </span>
                        <span>·</span>
                        <code className="font-mono font-semibold text-[#1E7A56] bg-[#F2F8F4] px-2 py-0.5 rounded">
                          {lic.license_key}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyKey(lic.license_key)}
                          className="p-1 rounded hover:bg-[#EEF5F0] text-[#466155]"
                          title={lang === "tr" ? "Kodu Kopyala" : "Copy Code"}
                        >
                          {copiedKey === lic.license_key ? (
                            <Check className="w-3.5 h-3.5 text-[#1E7A56]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {lic.expires_at && (
                          <span>
                            · {lang === "tr" ? "Bitiş:" : "Expires:"}{" "}
                            {new Date(lic.expires_at).toLocaleString(
                              lang === "tr" ? "tr-TR" : "en-US"
                            )}
                          </span>
                        )}
                      </div>

                      {lic.email_status === "failed" && lic.email_error && (
                        <p className="text-xs text-rose-700">{lic.email_error}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs px-3 py-1.5 rounded-xl bg-[#F4F8F5] border border-[#E2ECE5] text-[#2F5243]">
                        {lang === "tr" ? "Cihaz:" : "Devices:"}{" "}
                        <strong className="text-[#0F3D2E]">
                          {lic.activations.length} / {product?.max_devices ?? "?"}
                        </strong>
                      </span>

                      {lic.delivery_url && (
                        <>
                          <button
                            type="button"
                            onClick={() => copyDeliveryLink(lic)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#CEDCD2] bg-white hover:bg-[#F4F7F5] text-[#0F3D2E] text-xs font-medium transition-colors"
                          >
                            {copiedLinkId === lic.id ? (
                              <Check className="w-3.5 h-3.5 text-[#1E7A56]" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                            {copiedLinkId === lic.id
                              ? lang === "tr"
                                ? "Kopyalandı"
                                : "Copied"
                              : lang === "tr"
                              ? "Linki Kopyala"
                              : "Copy Link"}
                          </button>

                          <a
                            href={lic.delivery_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#CEDCD2] bg-white hover:bg-[#F4F7F5] text-[#0F3D2E] text-xs font-medium"
                            title={
                              lang === "tr"
                                ? "Teslimat Ekranını Aç"
                                : "Open Delivery Portal"
                            }
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={resendingId === lic.id}
                        onClick={() => handleResendEmail(lic.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EEF6F0] hover:bg-[#E0EFE5] text-[#0F3D2E] text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        {resendingId === lic.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                        {lang === "tr" ? "E-posta Gönder" : "Send Email"}
                      </button>

                      {lic.status === "active" && (
                        <button
                          type="button"
                          onClick={() => handleRevoke(lic.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-colors"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {lang === "tr" ? "Erişimi Kapat" : "Revoke"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bound Devices */}
                  {lic.activations.length > 0 && (
                    <div className="pt-3 border-t border-[#EDF3EE] space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#61786C]">
                        {lang === "tr" ? "Bağlı Cihazlar" : "Connected Devices"}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {lic.activations.map((act) => (
                          <div
                            key={act.id}
                            className="flex items-center justify-between p-3 rounded-xl bg-[#FAFDFB] border border-[#E6EEE8] text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Laptop className="w-4 h-4 text-[#1E7A56] shrink-0" />
                              <div className="min-w-0">
                                <p className="font-medium text-[#132A20] truncate">
                                  {act.device_label ||
                                    (lang === "tr"
                                      ? "Kayıtlı Cihaz"
                                      : "Bound Device")}
                                </p>
                                <p className="text-[11px] text-[#61786C] font-mono truncate">
                                  IP: {act.ip_address} · {act.hwid_fingerprint}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveDevice(lic.id, act.id)}
                              className="p-1.5 rounded-lg text-[#7A9185] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title={
                                lang === "tr"
                                  ? "Cihaz Hakkını Serbest Bırak"
                                  : "Free Device Slot"
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
