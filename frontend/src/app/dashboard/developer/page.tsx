"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  KeyRound,
  Laptop,
  Loader2,
  Terminal,
  XCircle,
} from "lucide-react";
import { api, API_BASE, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { User } from "@/types";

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

export default function DeveloperToolsPage() {
  const { lang } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [licenseKey, setLicenseKey] = useState("");
  const [productId, setProductId] = useState("");
  const [hwid, setHwid] = useState("HWID-MACBOOK-001");
  const [deviceLabel, setDeviceLabel] = useState("MacBook Pro");
  const [ipOverride, setIpOverride] = useState("192.168.1.10");
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);

  useEffect(() => {
    api.getMe().then(setUser).catch(() => {});
  }, []);

  function pushLog(endpoint: string, status: number, ok: boolean, body: unknown) {
    setLogs((prev) => [
      {
        endpoint,
        status,
        ok,
        body,
        timestamp: new Date().toLocaleTimeString(lang === "tr" ? "tr-TR" : "en-US"),
      },
      ...prev,
    ]);
  }

  async function handleVerify() {
    if (!licenseKey.trim()) return;
    setBusy(true);
    try {
      const res = await api.verifyLicense({
        license_key: licenseKey.trim(),
        hwid_fingerprint: hwid.trim() || undefined,
      });
      if (!productId && res.product_id) setProductId(res.product_id);
      pushLog("POST /licenses/verify", 200, true, res);
    } catch (err) {
      pushLog(
        "POST /licenses/verify",
        err instanceof ApiError ? err.status : 0,
        false,
        { detail: err instanceof ApiError ? err.detail : "Connection error" }
      );
    } finally {
      setBusy(false);
    }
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
        user?.api_key
      );
      if (!productId && res.product_id) setProductId(res.product_id);
      pushLog("POST /licenses/activate", 200, true, res);
    } catch (err) {
      pushLog(
        "POST /licenses/activate",
        err instanceof ApiError ? err.status : 0,
        false,
        { detail: err instanceof ApiError ? err.detail : "Connection error" }
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadPdf() {
    if (!licenseKey.trim() || !productId.trim()) {
      pushLog("GET /products/{id}/download", 400, false, {
        detail:
          lang === "tr"
            ? "Önce Doğrula veya Cihaz Bağla butonuna basın (Ürün ID otomatik dolar)."
            : "Click Verify or Activate first to populate Product ID.",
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
      pushLog(`GET /products/${productId}/download`, 200, true, {
        downloaded: true,
        filename,
        size_bytes: blob.size,
        forensic_ref: forensicRef,
      });
    } catch (err) {
      pushLog(
        `GET /products/${productId}/download`,
        err instanceof ApiError ? err.status : 0,
        false,
        { detail: err instanceof ApiError ? err.detail : "Download failed" }
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F3D2E] tracking-tight flex items-center gap-2">
          <Code2 className="w-6 h-6 text-[#1E7A56]" />
          {lang === "tr" ? "Geliştirici & API Araçları" : "Developer & API Tools"}
        </h1>
        <p className="text-sm text-[#546F62] mt-1">
          {lang === "tr"
            ? "Kendi uygulamanızdan veya mağazanızdan lisans doğrulama, cihaz limiti testi ve API entegrasyonu için bu alanı kullanabilirsiniz."
            : "Use your API key and live device simulator to test integrations from your own app or storefront."}
        </p>
      </div>

      {/* Seller API Key Box */}
      <div className="p-5 rounded-2xl bg-[#F5FAF7] border border-[#DCE8E0] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5243]">
            {lang === "tr" ? "Satıcı X-API-Key & API Adresi" : "Seller X-API-Key & Endpoint"}
          </p>
          <p className="font-mono text-sm text-[#0F3D2E] break-all">
            {user?.api_key || "—"}
          </p>
          <p className="text-[11px] text-[#5B7468] font-mono">
            Base URL: {API_BASE}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user?.api_key) return;
            navigator.clipboard.writeText(user.api_key);
            setCopiedKey(true);
            setTimeout(() => setCopiedKey(false), 1500);
          }}
          className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#CEDCD2] hover:bg-[#EDF5F0] text-xs font-semibold text-[#0F3D2E]"
        >
          {copiedKey ? (
            <Check className="w-3.5 h-3.5 text-[#1E7A56]" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          {copiedKey
            ? lang === "tr"
              ? "Kopyalandı"
              : "Copied"
            : lang === "tr"
            ? "API Anahtarını Kopyala"
            : "Copy API Key"}
        </button>
      </div>

      {/* Live Device Limit & API Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white border border-[#E2ECE5] space-y-4">
          <h2 className="font-semibold text-[#0F3D2E] flex items-center gap-2 text-base">
            <KeyRound className="w-4 h-4 text-[#1E7A56]" />
            {lang === "tr"
              ? "Cihaz Limiti & API Simülatörü"
              : "Device Limit & API Simulator"}
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#466155] mb-1">
                {lang === "tr" ? "Lisans / Erişim Kodu" : "License Key"}
              </label>
              <input
                type="text"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="UI26-XXXX-XXXX-XXXX"
                className="w-full px-3.5 py-2 rounded-xl border border-[#CEDCD2] font-mono text-sm text-[#0F3D2E] focus:outline-none focus:border-[#0F3D2E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#466155] mb-1.5">
                {lang === "tr" ? "Hızlı Cihaz Seçimi:" : "Quick Device Preset:"}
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
                        ? "bg-[#E6F5EC] border-[#0F3D2E] text-[#0F3D2E] font-semibold"
                        : "bg-white border-[#DCE5DE] text-[#546F62] hover:bg-[#F4F8F5]"
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#466155] mb-1">
                  HWID
                </label>
                <input
                  type="text"
                  value={hwid}
                  onChange={(e) => setHwid(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CEDCD2] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#466155] mb-1">
                  IP
                </label>
                <input
                  type="text"
                  value={ipOverride}
                  onChange={(e) => setIpOverride(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#CEDCD2] text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2">
            <button
              type="button"
              disabled={busy || !licenseKey}
              onClick={handleVerify}
              className="py-2.5 px-3 rounded-xl border border-[#CEDCD2] bg-white hover:bg-[#F4F7F5] disabled:opacity-50 text-xs font-semibold text-[#0F3D2E]"
            >
              1. Verify
            </button>
            <button
              type="button"
              disabled={busy || !licenseKey}
              onClick={handleActivate}
              className="py-2.5 px-3 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-50 text-xs font-semibold text-white"
            >
              2. Activate
            </button>
            <button
              type="button"
              disabled={busy || !licenseKey}
              onClick={handleDownloadPdf}
              className="py-2.5 px-3 rounded-xl bg-[#EEF6F0] hover:bg-[#E0EFE5] disabled:opacity-50 text-xs font-semibold text-[#0F3D2E] inline-flex items-center justify-center gap-1"
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              3. PDF
            </button>
          </div>
        </div>

        {/* Live API Response Console */}
        <div className="p-6 rounded-2xl bg-[#FAFDFB] border border-[#E2ECE5] flex flex-col h-[420px]">
          <div className="flex items-center justify-between pb-3 border-b border-[#E6EEE8]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F3D2E]">
              <Terminal className="w-4 h-4 text-[#1E7A56]" />
              {lang === "tr" ? "Canlı API Yanıtları" : "Live API Responses"}
            </div>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setLogs([])}
                className="text-xs text-[#61786C] hover:text-[#0F3D2E]"
              >
                {lang === "tr" ? "Temizle" : "Clear"}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto pt-4 space-y-3">
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#6B8277] text-center px-6">
                {lang === "tr"
                  ? "Soldaki butonlardan birine tıkladığınızda HTTP durum kodu (200 OK / 403 Forbidden) ve JSON yanıtı burada görünür."
                  : "Trigger any action on the left to inspect live HTTP status codes and JSON responses."}
              </div>
            ) : (
              logs.map((entry, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-xs ${
                    entry.ok
                      ? "bg-[#F2FAF5] border-[#BFE2CB]"
                      : "bg-rose-50 border-rose-200"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono font-semibold text-[#0F3D2E] flex items-center gap-1.5">
                      {entry.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1E7A56]" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      {entry.endpoint}
                    </span>
                    <span className="font-mono font-bold text-[11px]">
                      HTTP {entry.status}
                    </span>
                  </div>
                  <pre className="overflow-x-auto text-[11px] font-mono text-[#233D31] bg-white p-2.5 rounded-lg border border-[#E6EEE8]">
                    {JSON.stringify(entry.body, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
