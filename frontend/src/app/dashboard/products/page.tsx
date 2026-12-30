"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Product } from "@/types";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create form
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
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Ürün oluşturulamadı.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePdfUpload(productId: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploadingId(productId);
    try {
      await api.uploadProductPdf(productId, file);
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "PDF yüklenemedi.");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleDelete(productId: string) {
    if (!confirm("Bu ürünü ve bağlı tüm lisansları silmek istiyor musunuz?")) {
      return;
    }
    await api.deleteProduct(productId);
    await loadProducts();
  }

  function copyId(id: string) {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white">Ürünler & PDF Yönetimi</h1>
        <p className="text-sm text-slate-400 mt-1">
          Dijital ürün oluşturun, maksimum cihaz/IP limitini belirleyin ve
          orijinal PDF dosyasını yükleyin.
        </p>
      </div>

      {/* Create Product Form */}
      <form
        onSubmit={handleCreate}
        className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 space-y-4"
      >
        <h2 className="font-semibold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-emerald-400" />
          Yeni Dijital Ürün Ekle
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Ürün Adı</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Siber Güvenlik El Kitabı"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Lisans Ön Eki (Prefix)
            </label>
            <input
              type="text"
              required
              maxLength={8}
              value={slugPrefix}
              onChange={(e) => setSlugPrefix(e.target.value.toUpperCase())}
              placeholder="EBOOK"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Max Cihaz
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxDevices}
                onChange={(e) => setMaxDevices(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max IP</label>
              <input
                type="number"
                min={1}
                max={500}
                value={maxIps}
                onChange={(e) => setMaxIps(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Açıklama (Opsiyonel)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ürün hakkında kısa bilgi..."
            className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Ürünü Oluştur
        </button>
      </form>

      {/* Product List */}
      <div className="space-y-4">
        <h2 className="font-semibold text-white">Kayıtlı Ürünler ({products.length})</h2>
        {loading ? (
          <p className="text-sm text-slate-400">Yükleniyor...</p>
        ) : products.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#0f1629] border border-slate-800 text-center text-sm text-slate-500">
            Henüz ürün eklenmedi. Yukarıdaki formdan ilk ürününüzü oluşturun.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-mono text-xs mb-2">
                        {prod.slug_prefix}-XXXX
                      </span>
                      <h3 className="font-semibold text-white text-lg">
                        {prod.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(prod.id)}
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Ürünü Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {prod.description && (
                    <p className="text-xs text-slate-400 mt-1">
                      {prod.description}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-300">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800">
                      Max Cihaz: <strong>{prod.max_devices}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800">
                      Max IP: <strong>{prod.max_ips}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyId(prod.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 inline-flex items-center gap-1.5 font-mono text-slate-400"
                      title="Ürün ID Kopyala"
                    >
                      ID: {prod.id.slice(0, 8)}...
                      {copiedId === prod.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {/* PDF Upload Box */}
                <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                    {prod.original_filename ? (
                      <span className="text-slate-200 truncate">
                        {prod.original_filename} (
                        {(prod.file_size_bytes / 1024).toFixed(1)} KB)
                      </span>
                    ) : (
                      <span className="text-amber-400">
                        Henüz PDF yüklenmedi
                      </span>
                    )}
                  </div>

                  <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-medium transition-colors">
                    {uploadingId === prod.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {prod.original_filename ? "PDF Güncelle" : "PDF Yükle"}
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
