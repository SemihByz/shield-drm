"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Ban,
  Download,
  KeyRound,
  Package,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import type { DownloadLog, License, Product } from "@/types";

export default function DashboardOverviewPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [logs, setLogs] = useState<DownloadLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.listProducts(),
      api.listLicenses(),
      api.listDownloadLogs(),
    ])
      .then(([p, l, d]) => {
        setProducts(p);
        setLicenses(l);
        setLogs(d);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeLicenses = licenses.filter((l) => l.status === "active").length;
  const revokedLicenses = licenses.filter((l) => l.status === "revoked").length;
  const totalActivations = licenses.reduce(
    (sum, l) => sum + l.activations.length,
    0
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Genel Bakış</h1>
          <p className="text-sm text-slate-400 mt-1">
            Dijital ürünlerinizin lisans, cihaz aktivasyonu ve indirme özeti.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/dashboard/products"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white transition-colors"
          >
            + Yeni Ürün / PDF
          </Link>
          <Link
            href="/dashboard/licenses"
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-sm font-semibold text-slate-950 transition-colors"
          >
            + Lisans Üret
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-2xl bg-[#0f1629] border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Toplam Ürün</span>
            <Package className="w-4 h-4 text-sky-400" />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {loading ? "—" : products.length}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0f1629] border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Aktif Lisans</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {loading ? "—" : activeLicenses}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totalActivations} bağlı cihaz
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0f1629] border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>İptal Edilen (Revoked)</span>
            <Ban className="w-4 h-4 text-rose-400" />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {loading ? "—" : revokedLicenses}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0f1629] border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
            <span>Filigranlı İndirme</span>
            <Download className="w-4 h-4 text-amber-400" />
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {loading ? "—" : logs.length}
          </p>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800">
          <h2 className="font-semibold text-white flex items-center gap-2 mb-4">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            Son Üretilen Lisanslar
          </h2>
          {licenses.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz lisans üretilmedi.</p>
          ) : (
            <div className="space-y-3">
              {licenses.slice(0, 5).map((lic) => (
                <div
                  key={lic.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70 border border-slate-800/80"
                >
                  <div>
                    <p className="text-sm font-mono text-emerald-400">
                      {lic.license_key}
                    </p>
                    <p className="text-xs text-slate-400">
                      {lic.customer_name} ({lic.customer_email})
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      lic.status === "active"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : lic.status === "expired"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {lic.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800">
          <h2 className="font-semibold text-white flex items-center gap-2 mb-4">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Son Forensic İndirme Kayıtları
          </h2>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz indirme kaydı yok.</p>
          ) : (
            <div className="space-y-3">
              {logs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70 border border-slate-800/80"
                >
                  <div>
                    <p className="text-xs font-mono text-sky-400">
                      Ref: {log.forensic_hash.slice(0, 16)}...
                    </p>
                    <p className="text-xs text-slate-400">IP: {log.ip_address}</p>
                  </div>
                  <span className="text-xs text-slate-500">
                    {new Date(log.downloaded_at).toLocaleString("tr-TR")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
