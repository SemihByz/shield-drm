"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  Check,
  FileWarning,
  Fingerprint,
  Laptop,
  Lock,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import type { Lang } from "@/lib/i18n";

const COPIES = [
  { num: 1, short: "Z. KAYA", full: "Zeynep Kaya", email: "zeynep@ornek.com" },
  { num: 2, short: "M. DEMİR", full: "Mert Demir", email: "mert@ornek.com" },
  { num: 3, short: "C. AYDIN", full: "Caner Aydın", email: "caner@ornek.com" },
  { num: 4, short: "E. ŞAHİN", full: "Elif Şahin", email: "elif@ornek.com" },
  { num: 5, short: "B. TUNA", full: "Burak Tuna", email: "burak@ornek.com" },
];

/**
 * Hero Visual Stage — Inspired directly by visual branching intelligence:
 * ONE MASTER DOCUMENT -> 5 UNIQUELY WATERMARKED COPIES -> LEAKED PAGE IDENTIFIED
 */
export function DocumentBranchingStage({ lang }: { lang: Lang }) {
  const [activeIdx, setActiveIdx] = useState(2); // Default Copy 3
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIdx((i) => (i + 1) % COPIES.length);
    }, 3400);
    return () => clearInterval(id);
  }, [paused]);

  const activeCopy = COPIES[activeIdx];

  // Y positions (%) for the 5 branching arrows
  const branchYs = [10, 30, 50, 70, 90];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative rounded-3xl bg-[#0F3D2E] dark:bg-[#0E2E22] text-white p-6 sm:p-8 lg:p-10 shadow-[0_28px_70px_-24px_rgba(15,61,46,0.45)] overflow-hidden border border-[#1E5643] dark:border-[#235440]"
    >
      {/* Subtle architectural dot pattern */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(#BBF7D0 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      />

      {/* Top mini legend */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-6 mb-6 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs font-medium text-[#BBF7D0]">
          <span className="w-2 h-2 rounded-full bg-[#F5B942] animate-pulse" />
          {lang === "tr"
            ? "Görsel Akış: Tek Dosya → Kişiye Özel Kopyalar → Anında Sızıntı Tespiti"
            : "Visual Flow: One File → Unique Personal Copies → Instant Leak Match"}
        </div>
        <span className="text-[11px] text-white/60">
          {lang === "tr"
            ? "İncelemek için herhangi bir kopyaya tıklayın"
            : "Click any copy to inspect"}
        </span>
      </div>

      {/* Main 3-Column Branching Diagram */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-2 items-center">
        {/* COL 1: ONE MASTER DOCUMENT */}
        <div className="lg:col-span-3 flex flex-col items-center">
          <div className="pdf-paper w-44 sm:w-48 rounded-lg bg-white text-[#14241C] p-4 shadow-2xl border border-white/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[7px] font-bold tracking-widest uppercase text-[#567063]">
                SHIELDDRM
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#0F3D2E] text-white text-[7px] font-bold tracking-wider">
                MASTER
              </span>
            </div>
            <p className="text-xs font-bold text-[#0F3D2E] leading-tight">
              {lang === "tr" ? "UI Tasarım Rehberi" : "UI Design Handbook"}
            </p>
            <p className="text-[8px] text-[#5C7569] mt-0.5">
              {lang === "tr" ? "Orijinal Temiz Kopya" : "Original Master File"}
            </p>

            <div className="mt-3 space-y-1.5">
              <div className="h-1.5 w-full rounded bg-slate-200" />
              <div className="h-1.5 w-11/12 rounded bg-slate-200" />
              <div className="h-1.5 w-4/5 rounded bg-slate-200" />
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100 space-y-1">
              <div className="flex justify-between text-[7px] text-slate-500">
                <span>{lang === "tr" ? "Bölüm 1" : "Chapter 1"}</span>
                <span className="font-semibold text-[#0F3D2E]">24 s.</span>
              </div>
              <div className="flex justify-between text-[7px] text-slate-500">
                <span>{lang === "tr" ? "Bölüm 2" : "Chapter 2"}</span>
                <span className="font-semibold text-[#0F3D2E]">48 s.</span>
              </div>
              <div className="flex justify-between text-[7px] text-slate-500">
                <span>{lang === "tr" ? "Şablonlar" : "Templates"}</span>
                <span className="font-semibold text-[#0F3D2E]">120 s.</span>
              </div>
            </div>

            <div className="mt-4 pt-2 border-t border-slate-100 flex justify-between text-[6px] text-slate-400">
              <span>© 2026</span>
              <span>{lang === "tr" ? "Sayfa 1 / 120" : "Page 1 of 120"}</span>
            </div>
          </div>

          <p className="mt-4 text-xs font-semibold tracking-[0.18em] uppercase text-[#D1FAE5]">
            {lang === "tr" ? "TEK ORİJİNAL BELGE" : "ONE DOCUMENT"}
          </p>
        </div>

        {/* SVG FANNING ARROWS (Desktop) */}
        <div className="hidden lg:flex lg:col-span-1 h-[340px] items-center justify-center">
          <svg
            viewBox="0 0 80 340"
            className="w-full h-full overflow-visible"
            fill="none"
          >
            {branchYs.map((pct, idx) => {
              const targetY = (pct / 100) * 340;
              const isActive = idx === activeIdx;
              return (
                <g key={idx}>
                  <path
                    d={`M 0 170 C 38 170, 42 ${targetY}, 80 ${targetY}`}
                    stroke={isActive ? "#F5B942" : "rgba(187,247,208,0.28)"}
                    strokeWidth={isActive ? "2.4" : "1.2"}
                    className="transition-all duration-500"
                  />
                  {isActive && (
                    <circle r="3.5" fill="#F5B942">
                      <animateMotion
                        dur="1.4s"
                        repeatCount="indefinite"
                        path={`M 0 170 C 38 170, 42 ${targetY}, 80 ${targetY}`}
                      />
                    </circle>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* COL 2: 5 UNIQUELY STAMPED MINI COPIES */}
        <div className="lg:col-span-4 space-y-2.5">
          {COPIES.map((copy, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={copy.num}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`w-full flex items-center gap-3 group text-left transition-all duration-300 ${
                  isActive ? "scale-[1.02]" : "opacity-75 hover:opacity-100"
                }`}
              >
                {/* Miniature Watermarked Page */}
                <div
                  className={`pdf-paper relative w-14 h-[62px] shrink-0 rounded bg-white p-1.5 shadow overflow-hidden border transition-all ${
                    isActive
                      ? "border-[#F5B942] ring-2 ring-[#F5B942]/50"
                      : "border-white/40"
                  }`}
                >
                  <div className="h-1 w-8 rounded bg-[#0F3D2E]/80 mb-1" />
                  <div className="space-y-0.5">
                    <div className="h-0.5 w-full bg-slate-200" />
                    <div className="h-0.5 w-5/6 bg-slate-200" />
                    <div className="h-0.5 w-full bg-slate-200" />
                    <div className="h-0.5 w-4/5 bg-slate-200" />
                  </div>
                  {/* Faint diagonal personal watermark */}
                  <span
                    className={`pointer-events-none absolute inset-0 flex items-center justify-center -rotate-30 text-[7px] font-extrabold tracking-tight select-none ${
                      isActive ? "text-[#D97706]/45" : "text-[#0F3D2E]/22"
                    }`}
                  >
                    {copy.short}
                  </span>
                </div>

                {/* Buyer Pill Label */}
                <div
                  className={`flex-1 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium transition-all flex items-center justify-between ${
                    isActive
                      ? "bg-[#F5B942] text-[#0F2A1F] font-semibold shadow-lg shadow-[#F5B942]/20"
                      : "bg-white/10 text-[#E2F2E8] hover:bg-white/15"
                  }`}
                >
                  <span className="truncate">
                    {lang === "tr" ? `Kopya ${copy.num}` : `Copy ${copy.num}`} ·{" "}
                    {copy.full}
                  </span>
                  {isActive && (
                    <span className="hidden sm:inline-block w-2 h-2 rounded-full bg-[#0F2A1F] shrink-0 ml-2" />
                  )}
                </div>

                {/* Connector line right (Desktop, active only) */}
                <div className="hidden lg:flex items-center w-8 shrink-0">
                  {isActive && (
                    <div className="w-full h-[2.5px] bg-[#F5B942] relative rounded-full">
                      <span className="absolute -right-1 -top-[3px] w-0 h-0 border-y-[4px] border-y-transparent border-l-[6px] border-l-[#F5B942]" />
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* COL 3: ZOOMED LEAKED PAGE + SOURCE REVEALED */}
        <div className="lg:col-span-4 flex flex-col items-center">
          <div className="pdf-paper relative w-full max-w-[270px] rounded-xl bg-white text-[#14241C] p-5 shadow-2xl border-2 border-[#F5B942]/80 -rotate-1 hover:rotate-0 transition-transform duration-500 overflow-hidden">
            {/* Sweeping forensic scan beam */}
            <div className="animate-scan-beam pointer-events-none absolute left-0 right-0 h-10 -translate-y-1/2 bg-gradient-to-b from-transparent via-emerald-400/20 to-transparent border-y border-emerald-500/40 z-20" />

            {/* Diagonal watermark */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center -rotate-24 select-none z-10">
              <span className="text-2xl font-extrabold tracking-widest text-[#0F3D2E]/[0.07]">
                {activeCopy.short}
              </span>
            </div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[8px] font-bold tracking-widest uppercase text-[#567063]">
                  SHIELDDRM
                </span>
                <span className="px-2 py-0.5 rounded bg-[#0F3D2E] text-[#BBF7D0] text-[8px] font-mono font-bold">
                  {lang === "tr"
                    ? `KOPYA 0${activeCopy.num}`
                    : `COPY 0${activeCopy.num}`}
                </span>
              </div>

              <p className="text-sm font-bold text-[#0F3D2E]">
                {lang === "tr" ? "UI Tasarım Rehberi" : "UI Design Handbook"}
              </p>
              <p className="text-[9px] text-[#5B7468] mt-0.5">
                {lang === "tr"
                  ? "Gizli içerik · Kişiye özel lisanslı nüsha"
                  : "Confidential · Personalized licensed copy"}
              </p>

              <div className="mt-3.5 space-y-1.5">
                <div className="h-1.5 w-full rounded bg-slate-200" />
                <div className="h-1.5 w-11/12 rounded bg-slate-200" />
                <div className="h-1.5 w-4/5 rounded bg-slate-200" />
              </div>

              {/* Hidden Trace Reveal Pill */}
              <div className="mt-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-2.5 flex items-center gap-2">
                <Fingerprint className="w-4 h-4 text-[#0F3D2E] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] font-bold text-[#0F3D2E] truncate">
                    {lang === "tr"
                      ? `Görünmez İz: ${activeCopy.full}`
                      : `Hidden Trace: ${activeCopy.full}`}
                  </p>
                  <p className="text-[8px] text-[#2D6A4F] truncate">
                    {activeCopy.email} · UI26-0{activeCopy.num}F4
                  </p>
                </div>
              </div>

              {/* Subtle Footer Watermark */}
              <div className="mt-4 pt-2 border-t border-slate-100 flex items-center justify-between text-[7px] text-[#5A7266]">
                <span className="truncate">
                  {lang === "tr"
                    ? `${activeCopy.full} adına · Paylaşmayınız`
                    : `Prepared for ${activeCopy.full} · Do not forward`}
                </span>
                <span className="shrink-0 ml-1">1/120</span>
              </div>
            </div>
          </div>

          {/* Bold Golden Leaked Page Callout */}
          <div className="mt-5 px-4 py-2 rounded-full bg-[#F5B942] text-[#0F2A1F] text-xs font-extrabold tracking-wider uppercase shadow-lg">
            {lang === "tr"
              ? `SIZDIRILAN SAYFA: KOPYA ${activeCopy.num}`
              : `LEAKED PAGE: COPY ${activeCopy.num}`}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 3 Visual Micro-Diagrams (Show, Don't Tell!)
 */
export function VisualFeatureStrip({ lang }: { lang: Lang }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Visual 1: Survives Metadata Wipe */}
      <div className="rounded-2xl bg-white border border-[#DCE5DE] p-6 flex flex-col justify-between gap-5">
        <div className="rounded-xl bg-[#F4F8F5] border border-[#E2ECE5] p-4 space-y-2.5">
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-rose-200/80 text-xs">
            <span className="flex items-center gap-2 text-slate-500 dark:text-slate-300 line-through">
              <FileWarning className="w-3.5 h-3.5 text-rose-500" />
              {lang === "tr" ? "PDF Üst Verisi" : "PDF Metadata"}
            </span>
            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
              {lang === "tr" ? "Silinse Bile" : "Even Wiped"}
            </span>
          </div>
          <div className="flex justify-center text-[#2D7A5E] text-xs font-bold">
            ↓
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0F3D2E] text-white text-xs">
            <span className="flex items-center gap-2 font-medium">
              <Fingerprint className="w-3.5 h-3.5 text-[#86EFAC]" />
              {lang === "tr" ? "Sayfa İçi Gizli İz" : "Page Invisible Layer"}
            </span>
            <span className="text-[10px] font-bold text-[#0F3D2E] bg-[#86EFAC] px-2 py-0.5 rounded-full">
              {lang === "tr" ? "Bulundu ✓" : "Found ✓"}
            </span>
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-[#0F3D2E] text-base">
            {lang === "tr"
              ? "Bilgiler silinse bile kaynak bulunur"
              : "Traceable even if metadata is wiped"}
          </h3>
          <p className="text-xs text-[#4E695D] mt-1 leading-relaxed">
            {lang === "tr"
              ? "Görünür yazı kesilse de sayfa içindeki 3 katmanlı görünmez iz alıcıyı ele verir."
              : "Even after cropping or scrubbing, embedded invisible layers still reveal the buyer."}
          </p>
        </div>
      </div>

      {/* Visual 2: Device Limit Shield */}
      <div className="rounded-2xl bg-white border border-[#DCE5DE] p-6 flex flex-col justify-between gap-5">
        <div className="rounded-xl bg-[#F4F8F5] border border-[#E2ECE5] p-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#0F3D2E] pb-1">
            <span>{lang === "tr" ? "Cihaz Hakkı" : "Device Limit"}</span>
            <span className="font-mono bg-[#E0F2E9] px-2 py-0.5 rounded">
              2 / 2
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-white border border-[#BBDAC5] p-2.5 text-center">
              <Laptop className="w-4 h-4 text-[#0F3D2E] mx-auto" />
              <span className="mt-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#0F3D2E] text-white">
                <Check className="w-2.5 h-2.5" />
              </span>
            </div>
            <div className="rounded-lg bg-white border border-[#BBDAC5] p-2.5 text-center">
              <Tablet className="w-4 h-4 text-[#0F3D2E] mx-auto" />
              <span className="mt-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#0F3D2E] text-white">
                <Check className="w-2.5 h-2.5" />
              </span>
            </div>
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-center">
              <Smartphone className="w-4 h-4 text-rose-600 mx-auto" />
              <span className="mt-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-600 text-white">
                <X className="w-2.5 h-2.5" />
              </span>
            </div>
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-[#0F3D2E] text-base">
            {lang === "tr"
              ? "Paylaşılan 3. cihaz anında engellenir"
              : "Extra shared devices blocked instantly"}
          </h3>
          <p className="text-xs text-[#4E695D] mt-1 leading-relaxed">
            {lang === "tr"
              ? "Her ürün için cihaz ve IP sınırı belirleyin; limit aşımında erişim otomatik durur."
              : "Set per-product device and IP limits; unauthorized extra shares stop automatically."}
          </p>
        </div>
      </div>

      {/* Visual 3: One-Click Revoke */}
      <div className="rounded-2xl bg-white border border-[#DCE5DE] p-6 flex flex-col justify-between gap-5">
        <div className="rounded-xl bg-[#F4F8F5] border border-[#E2ECE5] p-4 flex flex-col justify-center gap-2.5">
          <div className="flex items-center justify-between bg-white rounded-lg border border-[#DCE5DE] px-3 py-2">
            <div>
              <p className="text-xs font-semibold text-[#0F3D2E]">
                Caner Aydın
              </p>
              <p className="text-[10px] text-[#607A6E]">UI26-03F4</p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 text-white text-[10px] font-semibold">
              <Ban className="w-3 h-3" />
              {lang === "tr" ? "Erişimi Kapat" : "Revoke"}
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-[#2D6A4F]">
            <Lock className="w-3.5 h-3.5" />
            {lang === "tr"
              ? "İndirme ve tüm cihazlar anında durdurulur"
              : "Downloads & devices disabled immediately"}
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-[#0F3D2E] text-base">
            {lang === "tr"
              ? "Tek tıkla erişimi anında sonlandırın"
              : "Cut off leaked access in one click"}
          </h3>
          <p className="text-xs text-[#4E695D] mt-1 leading-relaxed">
            {lang === "tr"
              ? "Sızıntıyı tespit ettiğiniz ekrandan çıkmadan tek tıkla o müşterinin erişimini kapatın."
              : "Disable any leaked license directly from the inspection result in one click."}
          </p>
        </div>
      </div>
    </div>
  );
}
