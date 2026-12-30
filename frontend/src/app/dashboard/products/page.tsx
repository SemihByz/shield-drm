"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/types";

export default function ProductsPage() {
  const { lang } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slugPrefix, setSlugPrefix] = useState("EBOOK");
  const [maxDevices, setMaxDevices] = useState(2);
  const [maxIps, setMaxIps] = useState(3);
  const [description, setDescription] = useState("");

  async function loadProducts() {
    try {
      const data = await api.listProducts();
      setProducts(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await api.createProduct({
        name,
        slug_prefix: slugPrefix,
        max_devices: maxDevices,
        max_ips: maxIps,
        description: description || undefined,
      });
      setName("");
      setDescription("");
      setNotice(
        lang === "tr"
          ? "Ürün oluşturuldu. Şimdi aşağıdan orijinal PDF dosyasını yükleyebilirsiniz."
          : "Product created. Now upload the master PDF file below."
      );
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "Ürün oluşturulamadı."
          : "Could not create product."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePdfUpload(productId: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    setNotice(null);
    setUploadingId(productId);
    try {
      await api.uploadProductPdf(productId, file);
      setNotice(
        lang === "tr"
          ? "PDF dosyası güvenle yüklendi. Artık müşterilerinize kişiye özel kopya gönderebilirsiniz."
          : "Master PDF uploaded safely. You can now deliver personalized copies."
      );
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : lang === "tr"
          ? "PDF yüklenemedi."
          : "Could not upload PDF."
      );
    } finally {
      setUploadingId(null);
    }
  }

  async function handleDelete(productId: string) {
    const msg =
      lang === "tr"
        ? "Bu ürünü ve bağlı tüm müşteri erişimlerini silmek istiyor musunuz?"
        : "Delete this product and all associated customer accesses?";
    if (!confirm(msg)) return;
    await api.deleteProduct(productId);
    await loadProducts();
  }

  function copyId(id: string) {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F3D2E] tracking-tight">
          {lang === "tr" ? "Ürünlerim & PDF Yönetimi" : "My Products & PDFs"}
        </h1>
        <p className="text-sm text-[#546F62] mt-1">
          {lang === "tr"
            ? "Dijital ürünlerinizi tanımlayın, maksimum cihaz hakkını belirleyin ve orijinal PDF dosyasını yükleyin."
            : "Register your digital products, set per-buyer device limits, and upload the master PDF."}
        </p>
      </div>

      {/* Helpful Reassurance Banner */}
      <div className="rounded-2xl border border-[#DCE8E0] bg-[#F5FAF7] p-4 flex items-start gap-3 text-xs text-[#2F5243]">
        <Info className="w-4 h-4 text-[#0F3D2E] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {lang === "tr"
            ? "Orijinal PDF dosyanız değiştirilmeden saklanır. Her müşteri kendi bağlantısından indirirken kopyaya hem zarif görünür alıcı bilgisi hem de silinmeyen 3 katmanlı görünmez iz otomatik olarak işlenir."
            : "Your original PDF is stored untouched. Whenever a customer downloads via their personal link, visible buyer details and 3-layer invisible traces are applied dynamically in memory."}
        </p>
      </div>

      {/* Create Product Form */}
      <form
        onSubmit={handleCreate}
        className="p-6 rounded-2xl bg-white border border-[#E2ECE5] space-y-4 shadow-sm"
      >
        <h2 className="font-semibold text-[#0F3D2E] flex items-center gap-2 text-base">
          <Plus className="w-4 h-4 text-[#1E7A56]" />
          {lang === "tr" ? "Yeni Dijital Ürün Ekle" : "Add New Digital Product"}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-[#466155] mb-1">
              {lang === "tr" ? "Ürün Adı" : "Product Name"}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                lang === "tr"
                  ? "Örn: Modern UI Tasarım Rehberi"
                  : "e.g. Modern UI Design Handbook"
              }
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#466155] mb-1">
              {lang === "tr" ? "Kod Ön Eki" : "Code Prefix"}
            </label>
            <input
              type="text"
              required
              maxLength={8}
              value={slugPrefix}
              onChange={(e) => setSlugPrefix(e.target.value.toUpperCase())}
              placeholder="EBOOK"
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm font-mono text-[#0F3D2E] focus:outline-none focus:border-[#0F3D2E]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#466155] mb-1">
                {lang === "tr" ? "Max Cihaz" : "Max Devices"}
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxDevices}
                onChange={(e) => setMaxDevices(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#466155] mb-1">
                {lang === "tr" ? "Max IP" : "Max IPs"}
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={maxIps}
                onChange={(e) => setMaxIps(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#466155] mb-1">
            {lang === "tr"
              ? "Kısa Açıklama (Müşteri teslimat ekranında görünür · Opsiyonel)"
              : "Short Description (Shown on buyer delivery page · Optional)"}
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              lang === "tr"
                ? "Örn: 120 sayfalık etkileşimli arayüz rehberi ve kontrol listeleri."
                : "e.g. 120-page interactive UI guide and checklists."
            }
            className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CEDCD2] text-sm text-[#132A20] focus:outline-none focus:border-[#0F3D2E]"
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-[#EBF7EF] border border-[#BFE2CB] text-[#0F3D2E] text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1E7A56] shrink-0" />
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {lang === "tr" ? "Ürünü Oluştur" : "Create Product"}
        </button>
      </form>

      {/* Product List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-[#0F3D2E]">
            {lang === "tr" ? "Kayıtlı Ürünler" : "Your Products"} ({products.length})
          </h2>
        </div>

        {loading ? (
          <p className="text-sm text-[#5B7468]">
            {lang === "tr" ? "Yükleniyor..." : "Loading..."}
          </p>
        ) : products.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#FAFDFB] border border-[#E2ECE5] text-center text-sm text-[#61786C]">
            {lang === "tr"
              ? "Henüz ürün eklenmedi. Yukarıdaki formdan ilk ürününüzü oluşturun."
              : "No products yet. Create your first digital product above."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="p-6 rounded-2xl bg-white border border-[#E2ECE5] hover:border-[#BDD5C5] transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="px-2 py-0.5 rounded bg-[#F1F6F3] text-[#0F3D2E] font-mono text-[11px] font-semibold">
                          {prod.slug_prefix}-XXXX
                        </span>
                        {prod.original_filename ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F5EC] text-[#0F3D2E] text-[11px] font-medium">
                            <ShieldCheck className="w-3 h-3" />
                            {lang === "tr" ? "Koruma Hazır" : "Protected"}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-medium">
                            {lang === "tr" ? "PDF Bekleniyor" : "PDF Needed"}
                          </span>
                        )}
                      </div>
                      <h3 className="font-semibold text-[#0F3D2E] text-lg">
                        {prod.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(prod.id)}
                      className="p-2 rounded-lg text-[#7A9185] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title={lang === "tr" ? "Ürünü Sil" : "Delete Product"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {prod.description && (
                    <p className="text-xs text-[#546F62] mt-1 leading-relaxed">
                      {prod.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-[#3C574B]">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F5F9F6] border border-[#E2ECE5]">
                      {lang === "tr" ? "Max Cihaz:" : "Max Devices:"}{" "}
                      <strong className="text-[#0F3D2E]">{prod.max_devices}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#F5F9F6] border border-[#E2ECE5]">
                      {lang === "tr" ? "Max IP:" : "Max IPs:"}{" "}
                      <strong className="text-[#0F3D2E]">{prod.max_ips}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyId(prod.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#F5F9F6] border border-[#E2ECE5] hover:border-[#0F3D2E]/30 inline-flex items-center gap-1.5 font-mono text-[#546F62]"
                      title={lang === "tr" ? "Ürün ID Kopyala" : "Copy Product ID"}
                    >
                      ID: {prod.id.slice(0, 8)}
                      {copiedId === prod.id ? (
                        <Check className="w-3 h-3 text-[#1E7A56]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {/* PDF Upload Row */}
                <div className="pt-4 border-t border-[#EDF3EE] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <FileText className="w-4 h-4 text-[#1E7A56] shrink-0" />
                    {prod.original_filename ? (
                      <span className="text-[#132A20] font-medium truncate">
                        {prod.original_filename} (
                        {(prod.file_size_bytes / 1024).toFixed(1)} KB)
                      </span>
                    ) : (
                      <span className="text-amber-700">
                        {lang === "tr"
                          ? "Henüz PDF yüklenmedi"
                          : "No PDF uploaded yet"}
                      </span>
                    )}
                  </div>

                  <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#EEF6F0] hover:bg-[#DFEFE4] border border-[#C6DFCE] text-[#0F3D2E] text-xs font-semibold transition-colors">
                    {uploadingId === prod.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {prod.original_filename
                      ? lang === "tr"
                        ? "PDF Güncelle"
                        : "Replace PDF"
                      : lang === "tr"
                      ? "PDF Yükle"
                      : "Upload PDF"}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) =>
                        handlePdfUpload(prod.id, e.target.files?.[0])
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
