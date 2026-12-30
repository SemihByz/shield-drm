"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Ban,
  Check,
  Copy,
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
import type { License, Product } from "@/types";

function EmailStatusBadge({
  status,
  error,
}: {
  status: string;
  error: string | null;
}) {
  if (status === "sent") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400">
        <Mail className="w-3 h-3" />
        Gönderildi
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300">
        <Mail className="w-3 h-3" />
        Gönderiliyor
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span
        title={error || "SMTP gönderim hatası"}
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-300 cursor-help border border-rose-500/30"
      >
        <Mail className="w-3 h-3" />
        Hata
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400">
      <Mail className="w-3 h-3" />
      Atlandı
    </span>
  );
}

export default function LicensesPage() {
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
  const [sendEmail, setSendEmail] = useState(true);
  const [attachPdf, setAttachPdf] = useState(false);

  const [filterProductId, setFilterProductId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  async function loadData(activeFilter?: string) {
    const productFilter = activeFilter !== undefined ? activeFilter : filterProductId;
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
        setTimeout(() => {
          loadData();
        }, 2500);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Lisans üretilemedi.");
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
      setError(err instanceof ApiError ? err.detail : "E-posta gönderilemedi.");
    } finally {
      setResendingId(null);
    }
  }

  async function handleRevoke(licenseId: string) {
    if (
      !confirm(
        "Bu lisansı iptal (Revoke) etmek istiyor musunuz? İptal edilen lisansla aktivasyon ve PDF indirme anında engellenir."
      )
    ) {
      return;
    }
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
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">
          Lisanslar & Aktif Cihazlar
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Müşterileriniz için HMAC-SHA256 imzalı lisans anahtarı üretin, SMTP
          teslimat durumunu takip edin veya tek tıkla iptal (Revoke) edin.
        </p>
      </div>

      {/* Issue License Form */}
      <form
        onSubmit={handleCreateLicense}
        className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 space-y-4"
      >
        <h2 className="font-semibold text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-emerald-400" />
          Müşteri Adına Lisans Üret
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Ürün Seç</label>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              {products.length === 0 && (
                <option value="">Önce ürün eklemelisiniz</option>
              )}
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Max {p.max_devices} cihaz)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Müşteri Adı Soyadı
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Örn: Zeynep Kaya"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Müşteri E-postası
            </label>
            <input
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="zeynep@ornek.com"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Son Kullanma Tarihi (Opsiyonel)
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500 [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Email Delivery Options */}
        <div className="flex flex-wrap gap-6 pt-1 text-xs text-slate-300">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
            />
            <span>Müşteriye e-posta ile otomatik gönder</span>
          </label>

          <label
            className={`inline-flex items-center gap-2 select-none ${
              sendEmail ? "cursor-pointer" : "opacity-40 cursor-not-allowed"
            }`}
          >
            <input
              type="checkbox"
              disabled={!sendEmail}
              checked={attachPdf}
              onChange={(e) => setAttachPdf(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
            />
            <span>Filigranlı PDF&apos;i e-postaya ek (attachment) olarak koy</span>
          </label>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || products.length === 0}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Kriptografik Lisans Üret
        </button>
      </form>

      {/* License List */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-white">
            Üretilen Lisanslar ({filteredLicenses.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Anahtar, ad veya e-posta ara..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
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
            <button
              type="button"
              onClick={() => loadData()}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Yenile
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Yükleniyor...</p>
        ) : filteredLicenses.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#0f1629] border border-slate-800 text-center text-sm text-slate-500">
            {licenses.length === 0
              ? "Henüz lisans üretilmedi."
              : "Arama kriterine uygun lisans bulunamadı."}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredLicenses.map((lic) => {
              const product = productMap.get(lic.product_id);
              return (
                <div
                  key={lic.id}
                  className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-base font-semibold text-emerald-400">
                          {lic.license_key}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyKey(lic.license_key)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                          title="Lisans Anahtarını Kopyala"
                        >
                          {copiedKey === lic.license_key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            lic.status === "active"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : lic.status === "expired"
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-rose-500/15 text-rose-400"
                          }`}
                        >
                          {lic.status.toUpperCase()}
                        </span>
                        <EmailStatusBadge
                          status={lic.email_status}
                          error={lic.email_error}
                        />
                      </div>

                      <p className="text-sm text-slate-300">
                        {lic.customer_name}{" "}
                        <span className="text-slate-500">
                          ({lic.customer_email})
                        </span>{" "}
                        • Ürün:{" "}
                        <span className="text-sky-400">
                          {product?.name || lic.product_id}
                        </span>
                        {lic.expires_at && (
                          <span className="text-slate-400">
                            {" "}
                            • Bitiş:{" "}
                            {new Date(lic.expires_at).toLocaleString("tr-TR")}
                          </span>
                        )}
                      </p>

                      {lic.email_status === "failed" && lic.email_error && (
                        <p className="text-xs text-rose-400">
                          SMTP Hatası: {lic.email_error}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
                        Cihazlar:{" "}
                        <strong>
                          {lic.activations.length} / {product?.max_devices ?? "?"}
                        </strong>
                      </span>

                      {lic.delivery_url && (
                        <button
                          type="button"
                          onClick={() => copyDeliveryLink(lic)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition-colors"
                        >
                          {copiedLinkId === lic.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5 text-sky-400" />
                          )}
                          {copiedLinkId === lic.id
                            ? "Link Kopyalandı"
                            : "Teslimat Linkini Kopyala"}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={resendingId === lic.id}
                        onClick={() => handleResendEmail(lic.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        {resendingId === lic.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                        Maili Tekrar Gönder
                      </button>

                      {lic.status === "active" && (
                        <button
                          type="button"
                          onClick={() => handleRevoke(lic.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-medium transition-colors"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          Tek Tıkla İptal (Revoke)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bound Devices */}
                  {lic.activations.length > 0 && (
                    <div className="pt-3 border-t border-slate-800/80 space-y-2">
                      <p className="text-xs font-medium text-slate-400">
                        Aktif Cihazlar:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {lic.activations.map((act) => (
                          <div
                            key={act.id}
                            className="flex items-center justify-between p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Laptop className="w-4 h-4 text-sky-400 shrink-0" />
                              <div className="min-w-0">
                                <p className="font-mono text-slate-200 truncate">
                                  {act.hwid_fingerprint}
                                </p>
                                <p className="text-slate-500">
                                  {act.device_label || "Bilinmeyen Cihaz"} • IP:{" "}
                                  {act.ip_address}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveDevice(lic.id, act.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                              title="Cihaz Slotunu Serbest Bırak"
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
