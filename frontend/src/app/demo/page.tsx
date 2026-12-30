"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  KeyRound,
  Laptop,
  Loader2,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";

interface ConsoleEntry {
  endpoint: string;
  status: number;
  ok: boolean;
  body: unknown;
  timestamp: string;
}

const PRESET_DEVICES = [
  { label: "MacBook Pro", hwid: "HWID-MACBOOK-001", ip: "192.168.1.10" },
  { label: "Windows Desktop", hwid: "HWID-WINPC-002", ip: "192.168.1.25" },
  { label: "iPad Pro (3. Cihaz)", hwid: "HWID-IPAD-003", ip: "10.0.0.42" },
];

export default function LiveDemoPage() {
  const [licenseKey, setLicenseKey] = useState("");
  const [productId, setProductId] = useState("");
  const [hwid, setHwid] = useState("HWID-MACBOOK-001");
  const [deviceLabel, setDeviceLabel] = useState("MacBook Pro");
  const [ipOverride, setIpOverride] = useState("192.168.1.10");
  const [sellerApiKey, setSellerApiKey] = useState("");

  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);

  function pushLog(endpoint: string, status: number, ok: boolean, body: unknown) {
    setLogs((prev) => [
      {
        endpoint,
        status,
        ok,
        body,
        timestamp: new Date().toLocaleTimeString("tr-TR"),
      },
      ...prev,
    ]);
  }

  async function handleActivate() {
    if (!licenseKey.trim() || !hwid.trim()) return;
    setBusy(true);
    try {
      const res = await api.activateLicense(
        {
          license_key: licenseKey.trim(),
          hwid_fingerprint: hwid.trim(),
          device_label: deviceLabel.trim() || undefined,
          ip_address: ipOverride.trim() || undefined,
        },
        sellerApiKey.trim() || undefined
      );
      if (!productId && res.product_id) {
        setProductId(res.product_id);
      }
      pushLog("POST /api/v1/licenses/activate", 200, true, res);
    } catch (err) {
      if (err instanceof ApiError) {
        pushLog("POST /api/v1/licenses/activate", err.status, false, {
          detail: err.detail,
        });
      } else {
        pushLog("POST /api/v1/licenses/activate", 0, false, {
          detail: "Bağlantı hatası",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify() {
    if (!licenseKey.trim()) return;
    setBusy(true);
    try {
      const res = await api.verifyLicense({
        license_key: licenseKey.trim(),
        hwid_fingerprint: hwid.trim() || undefined,
      });
      if (!productId && res.product_id) {
        setProductId(res.product_id);
      }
      pushLog("POST /api/v1/licenses/verify", 200, true, res);
    } catch (err) {
      if (err instanceof ApiError) {
        pushLog("POST /api/v1/licenses/verify", err.status, false, {
          detail: err.detail,
        });
      } else {
        pushLog("POST /api/v1/licenses/verify", 0, false, {
          detail: "Bağlantı hatası",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPdf() {
    if (!licenseKey.trim() || !productId.trim()) {
      pushLog("GET /api/v1/products/{id}/download", 400, false, {
        detail:
          "İndirme için Ürün ID ve Lisans Anahtarı gereklidir. (Verify veya Activate çağrısı Ürün ID'yi otomatik doldurur.)",
      });
      return;
    }
    setBusy(true);
    try {
      const { blob, filename, forensicRef } = await api.downloadWatermarkedPdf(
        productId.trim(),
        licenseKey.trim()
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      pushLog(`GET /api/v1/products/${productId}/download`, 200, true, {
        downloaded: true,
        filename,
        size_bytes: blob.size,
        forensic_ref: forensicRef,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        pushLog(`GET /api/v1/products/${productId}/download`, err.status, false, {
          detail: err.detail,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      <header className="border-b border-slate-800 bg-[#0b1120]/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="text-slate-400 hover:text-white inline-flex items-center gap-1.5 text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              Panele Dön
            </Link>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-2 font-semibold text-white">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Canlı Müşteri & API Demo Ekranı</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Simulator Controls */}
        <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800 space-y-5 h-fit">
          <div>
            <h1 className="text-lg font-semibold text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-400" />
              Lisans Aktivasyonu & PDF İndirme Simülatörü
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Satıcı panelinden ürettiğiniz bir lisansı aşağıya yapıştırıp farklı
              cihazlarla aktive etmeyi ve filigranlı PDF indirmeyi test edin.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Lisans Anahtarı
              </label>
              <input
                type="text"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="Örn: EBOOK-8F2A-91C4-D3B7"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-mono text-emerald-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Ürün ID (Verify/Activate sonrası otomatik dolar)
              </label>
              <input
                type="text"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                placeholder="UUID (İndirme için gerekli)"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Quick Device Presets */}
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                Hızlı Cihaz Seçimi (Limit Testi İçin):
              </label>
              <div className="flex flex-wrap gap-2">
                {PRESET_DEVICES.map((d) => (
                  <button
                    key={d.hwid}
                    type="button"
                    onClick={() => {
                      setHwid(d.hwid);
                      setDeviceLabel(d.label);
                      setIpOverride(d.ip);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                      hwid === d.hwid
                        ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  HWID / Cihaz Parmak İzi
                </label>
                <input
                  type="text"
                  value={hwid}
                  onChange={(e) => setHwid(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Simüle Edilen IP (X-API-Key gerekli)
                </label>
                <input
                  type="text"
                  value={ipOverride}
                  onChange={(e) => setIpOverride(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Satıcı X-API-Key (Opsiyonel — IP Override için)
              </label>
              <input
                type="password"
                value={sellerApiKey}
                onChange={(e) => setSellerApiKey(e.target.value)}
                placeholder="Boş bırakılırsa sunucu gerçek istemci IP'sini kullanır"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-300 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={busy || !licenseKey}
              onClick={handleVerify}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors"
            >
              1. Verify (Doğrula)
            </button>
            <button
              type="button"
              disabled={busy || !licenseKey}
              onClick={handleActivate}
              className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-xs font-semibold text-slate-950 transition-colors"
            >
              2. Activate (Cihaz Bağla)
            </button>
            <button
              type="button"
              disabled={busy || !licenseKey}
              onClick={handleDownloadPdf}
              className="py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-xs font-semibold text-slate-950 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              3. PDF İndir
            </button>
          </div>
        </div>

        {/* Right: Live API Console */}
        <div className="p-6 rounded-2xl bg-[#0b101e] border border-slate-800 flex flex-col h-[560px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Terminal className="w-4 h-4 text-sky-400" />
              Canlı API Yanıt Konsolu
            </div>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogs([])}
                className="text-xs text-slate-500 hover:text-slate-300"
              >
                Temizle
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto pt-4 space-y-3">
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-6">
                Soldaki butonlardan birine tıkladığınızda API isteğinin durum
                kodu (200 OK / 403 Forbidden) ve JSON yanıtı burada görünecektir.
              </div>
            ) : (
              logs.map((entry, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border text-xs ${
                    entry.ok
                      ? "bg-emerald-500/5 border-emerald-500/30"
                      : "bg-rose-500/5 border-rose-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono font-semibold text-slate-200 flex items-center gap-1.5">
                      {entry.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      {entry.endpoint}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-semibold ${
                        entry.ok
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      HTTP {entry.status}
                    </span>
                  </div>
                  <pre className="overflow-x-auto text-[11px] font-mono text-slate-300 bg-slate-950/70 p-2.5 rounded-lg">
                    {JSON.stringify(entry.body, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
