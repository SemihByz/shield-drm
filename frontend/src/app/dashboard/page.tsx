"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Download,
  FileSearch,
  KeyRound,
  Package,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { DownloadLog, License, Product } from "@/types";

export default function DashboardOverviewPage() {
  const { lang } = useI18n();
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

  const productsWithPdf = products.filter((p) => Boolean(p.original_filename)).length;
  const activeLicenses = licenses.filter((l) => l.status === "active").length;
  const revokedLicenses = licenses.filter((l) => l.status === "revoked").length;
  const totalActivations = licenses.reduce(
    (sum, l) => sum + l.activations.length,
    0
  );

  const productMap = new Map(products.map((p) => [p.id, p]));

  const steps =
    lang === "tr"
      ? [
          {
            title: "1. PDF Dosyanızı Yükleyin",
            desc: "Orijinal ürününüzü ekleyip cihaz limitini belirleyin.",
            done: productsWithPdf > 0,
            href: "/dashboard/products",
          },
          {
            title: "2. Müşteriye Erişim Verin",
            desc: "Kişiye özel teslimat bağlantısı oluşturup paylaşın.",
            done: licenses.length > 0,
            href: "/dashboard/licenses",
          },
          {
            title: "3. Sızıntı Kontrolü Yapın",
            desc: "İndirilen herhangi bir PDF'i yükleyip kime ait olduğunu görün.",
            done: logs.length > 0,
            href: "/dashboard/logs",
          },
        ]
      : [
          {
            title: "1. Upload Your PDF",
            desc: "Add your master file and configure device limits.",
            done: productsWithPdf > 0,
            href: "/dashboard/products",
          },
          {
            title: "2. Send Buyer Access",
            desc: "Generate a personalized delivery link or email.",
            done: licenses.length > 0,
            href: "/dashboard/licenses",
          },
          {
            title: "3. Run a Leak Check",
            desc: "Drop any downloaded PDF to trace its exact buyer.",
            done: logs.length > 0,
            href: "/dashboard/logs",
          },
        ];

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F3D2E] tracking-tight">
            {lang === "tr" ? "Genel Bakış" : "Overview"}
          </h1>
          <p className="text-sm text-[#546F62] mt-1">
            {lang === "tr"
              ? "Dijital ürünlerinizin koruma durumu, müşteri erişimleri ve son indirme hareketleri."
              : "Protection status across your digital products, buyer accesses, and recent downloads."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/dashboard/products"
            className="px-4 py-2 rounded-xl border border-[#D4E1D8] bg-white hover:bg-[#F4F7F5] text-sm font-medium text-[#0F3D2E] inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {lang === "tr" ? "Yeni Ürün / PDF" : "Add Product / PDF"}
          </Link>
          <Link
            href="/dashboard/licenses"
            className="px-4 py-2 rounded-xl bg-[#0F3D2E] hover:bg-[#16523E] text-sm font-medium text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {lang === "tr" ? "Müşteriye Erişim Ver" : "Grant Buyer Access"}
          </Link>
        </div>
      </div>

      {/* Informative 3-Step Workflow Guide */}
      <div className="rounded-2xl border border-[#DCE8E0] bg-[#F6FAF7] p-5">
        <div className="flex items-center justify-between mb-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F5A44]">
            {lang === "tr" ? "Hızlı Başlangıç Akışı" : "Quick Protection Workflow"}
          </p>
          <span className="text-xs text-[#546F62]">
            {lang === "tr"
              ? "Her adım 1 dakikadan kısa sürer"
              : "Each step takes under a minute"}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {steps.map((s) => (
            <Link
              key={s.title}
              href={s.href}
              className="group p-4 rounded-xl bg-white border border-[#E2ECE5] hover:border-[#0F3D2E]/40 transition-colors flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#0F3D2E]">
                  {s.title}
                </span>
                {s.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#1E7A56] shrink-0" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#7A9488] group-hover:translate-x-0.5 transition-transform shrink-0" />
                )}
              </div>
              <p className="text-xs text-[#5B7468] leading-relaxed">{s.desc}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* 4 Informative KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-[#E2ECE5] bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B7468]">
            <span>{lang === "tr" ? "Korumalı Ürün" : "Protected Products"}</span>
            <Package className="w-4 h-4 text-[#2D7A5E]" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold text-[#0F3D2E]">
            {loading ? "—" : products.length}
          </p>
          <p className="mt-1 text-xs text-[#647D71]">
            {loading
              ? ""
              : lang === "tr"
              ? `${productsWithPdf} üründe PDF dosyası yüklü`
              : `${productsWithPdf} with master PDF ready`}
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-[#E2ECE5] bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B7468]">
            <span>{lang === "tr" ? "Aktif Müşteri" : "Active Buyers"}</span>
            <ShieldCheck className="w-4 h-4 text-[#1E7A56]" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold text-[#0F3D2E]">
            {loading ? "—" : activeLicenses}
          </p>
          <p className="mt-1 text-xs text-[#647D71]">
            {loading
              ? ""
              : lang === "tr"
              ? `${totalActivations} bağlı cihaz izleniyor`
              : `${totalActivations} connected devices`}
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-[#E2ECE5] bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B7468]">
            <span>{lang === "tr" ? "Güvenli İndirme" : "Protected Downloads"}</span>
            <Download className="w-4 h-4 text-[#0F3D2E]" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold text-[#0F3D2E]">
            {loading ? "—" : logs.length}
          </p>
          <p className="mt-1 text-xs text-[#647D71]">
            {lang === "tr"
              ? "Her indirme kişisel iz taşır"
              : "Every download uniquely marked"}
          </p>
        </div>

        <div className="p-5 rounded-2xl border border-[#E2ECE5] bg-white">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B7468]">
            <span>{lang === "tr" ? "Kapatılan Erişim" : "Revoked Access"}</span>
            <Ban className="w-4 h-4 text-rose-600" />
          </div>
          <p className="mt-2.5 text-3xl font-semibold text-[#0F3D2E]">
            {loading ? "—" : revokedLicenses}
          </p>
          <p className="mt-1 text-xs text-[#647D71]">
            {lang === "tr"
              ? "Paylaşımı durdurulan hesaplar"
              : "Blocked from new downloads"}
          </p>
        </div>
      </div>

      {/* Two Informative Recent Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Buyer Access */}
        <div className="rounded-2xl border border-[#E2ECE5] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF3EE] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0F3D2E]" />
              <h2 className="text-sm font-semibold text-[#0F3D2E]">
                {lang === "tr"
                  ? "Son Oluşturulan Erişimler"
                  : "Recent Buyer Accesses"}
              </h2>
            </div>
            <Link
              href="/dashboard/licenses"
              className="text-xs font-medium text-[#2D7A5E] hover:underline"
            >
              {lang === "tr" ? "Tümünü yönet →" : "Manage all →"}
            </Link>
          </div>

          {licenses.length === 0 ? (
            <div className="p-6 text-sm text-[#647D71]">
              {lang === "tr"
                ? "Henüz müşteri erişimi oluşturulmadı."
                : "No buyer accesses issued yet."}
            </div>
          ) : (
            <div className="divide-y divide-[#F0F5F1]">
              {licenses.slice(0, 5).map((lic) => {
                const prod = productMap.get(lic.product_id);
                return (
                  <div
                    key={lic.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFDFB]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#132A20] truncate">
                        {lic.customer_name}
                      </p>
                      <p className="text-xs text-[#5E776B] truncate">
                        {prod?.name || lic.customer_email} ·{" "}
                        <span className="font-mono">{lic.license_key}</span>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                        lic.status === "active"
                          ? "bg-[#E6F5EC] text-[#0F3D2E]"
                          : lic.status === "expired"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {lic.status === "active"
                        ? lang === "tr"
                          ? "Aktif"
                          : "Active"
                        : lic.status === "expired"
                        ? lang === "tr"
                          ? "Süresi Doldu"
                          : "Expired"
                        : lang === "tr"
                        ? "İptal Edildi"
                        : "Revoked"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Protected Downloads */}
        <div className="rounded-2xl border border-[#E2ECE5] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EDF3EE] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSearch className="w-4 h-4 text-[#0F3D2E]" />
              <h2 className="text-sm font-semibold text-[#0F3D2E]">
                {lang === "tr"
                  ? "Son Korumalı İndirme Kayıtları"
                  : "Recent Protected Downloads"}
              </h2>
            </div>
            <Link
              href="/dashboard/logs"
              className="text-xs font-medium text-[#2D7A5E] hover:underline"
            >
              {lang === "tr" ? "Sızıntı kontrolü →" : "Leak checker →"}
            </Link>
          </div>

          {logs.length === 0 ? (
            <div className="p-6 text-sm text-[#647D71]">
              {lang === "tr"
                ? "Henüz indirme kaydı oluşmadı."
                : "No downloads recorded yet."}
            </div>
          ) : (
            <div className="divide-y divide-[#F0F5F1]">
              {logs.slice(0, 5).map((log) => {
                const prod = productMap.get(log.product_id);
                return (
                  <div
                    key={log.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFDFB]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#132A20] truncate">
                        {prod?.name || (lang === "tr" ? "PDF İndirmesi" : "PDF Download")}
                      </p>
                      <p className="text-xs text-[#5E776B] font-mono">
                        IP: {log.ip_address} · Ref: {log.forensic_hash.slice(0, 10)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-[#647D71]">
                      {new Date(log.downloaded_at).toLocaleDateString(
                        lang === "tr" ? "tr-TR" : "en-US",
                        { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
