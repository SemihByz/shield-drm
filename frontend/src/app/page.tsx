"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Globe,
  Loader2,
  Play,
  ShieldCheck,
} from "lucide-react";
import {
  DocumentBranchingStage,
  VisualFeatureStrip,
} from "@/components/VisualDiagrams";
import { api, setToken } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

export default function HomePage() {
  const router = useRouter();
  const { lang, toggleLang } = useI18n();
  const [yearly, setYearly] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  async function handleInstantDemo() {
    setDemoError(null);
    setDemoLoading(true);
    try {
      const { access_token } = await api.demoLogin();
      setToken(access_token);
      router.push("/dashboard");
    } catch {
      setDemoError(
        lang === "tr"
          ? "Demo sunucusu uyanıyor olabilir. Birkaç saniye sonra tekrar deneyin veya Giriş sayfasını kullanın."
          : "Demo server may be waking up. Please retry in a few seconds or open the Sign In page."
      );
    } finally {
      setDemoLoading(false);
    }
  }

  const tiers =
    lang === "tr"
      ? [
          {
            id: "free",
            name: "Başlangıç",
            tagline: "Bireysel içerik üreticileri ve deneme için",
            monthly: "₺0",
            yearly: "₺0",
            period: "/ ay",
            cta: "Ücretsiz Başla",
            popular: false,
            features: [
              "3 korumalı PDF ürünü",
              "Aylık 50 kişiye özel teslimat",
              "Görünür + 3 katmanlı görünmez iz",
              "Sızıntı kontrol aracı",
            ],
          },
          {
            id: "pro",
            name: "Üretici Pro",
            tagline: "E-kitap, kurs ve rehber satanlar için",
            monthly: "₺490",
            yearly: "₺390",
            period: "/ ay",
            cta: "Pro ile Başla",
            popular: true,
            features: [
              "Sınırsız PDF ürünü",
              "Aylık 2.500 kişiye özel teslimat",
              "Otomatik e-posta & teslimat portalı",
              "Cihaz limiti & tek tıkla iptal",
              "Öncelikli sızıntı analizi",
            ],
          },
          {
            id: "team",
            name: "Ekip & Yayınevi",
            tagline: "Eğitim kurumları ve yayınevleri için",
            monthly: "₺1.490",
            yearly: "₺1.190",
            period: "/ ay",
            cta: "Ekip Planını Seç",
            popular: false,
            features: [
              "Sınırsız ürün ve teslimat",
              "Özel markalı teslimat ekranı",
              "Geliştirici API & Webhook erişimi",
              "Çoklu ekip üyesi yönetimi",
              "Öncelikli destek ve SLA",
            ],
          },
        ]
      : [
          {
            id: "free",
            name: "Starter",
            tagline: "For independent creators getting started",
            monthly: "$0",
            yearly: "$0",
            period: "/ mo",
            cta: "Start Free",
            popular: false,
            features: [
              "3 protected PDF products",
              "50 personalized deliveries / mo",
              "Visible + 3-layer invisible trace",
              "Instant leak checker",
            ],
          },
          {
            id: "pro",
            name: "Creator Pro",
            tagline: "For active e-book, course & guide sellers",
            monthly: "$19",
            yearly: "$15",
            period: "/ mo",
            cta: "Start Pro",
            popular: true,
            features: [
              "Unlimited PDF products",
              "2,500 personalized deliveries / mo",
              "Automated email & delivery portal",
              "Device limits & one-click revoke",
              "Priority forensic checks",
            ],
          },
          {
            id: "team",
            name: "Team & Publisher",
            tagline: "For academies, publishers & teams",
            monthly: "$59",
            yearly: "$47",
            period: "/ mo",
            cta: "Choose Team",
            popular: false,
            features: [
              "Unlimited products & deliveries",
              "Custom branded delivery portal",
              "Developer API & Webhooks",
              "Multi-seat team workspace",
              "Dedicated support & SLA",
            ],
          },
        ];

  const faqs =
    lang === "tr"
      ? [
          {
            q: "Orijinal PDF dosyamın kalitesi veya tasarımı bozulur mu?",
            a: "Hayır. Orijinal dosyanız hiç değiştirilmeden saklanır. Yalnızca alıcı indirirken kopyanın üzerine zarif ve okunabilirliği bozmayan bir iz eklenir.",
          },
          {
            q: "Alıcı PDF bilgilerini (metadata) silerse sızıntı yine de bulunur mu?",
            a: "Evet. ShieldDRM dosya üst verisinden bağımsız olarak sayfa içine görünmez katmanlar yerleştirir; meta veriler temizlense veya alt yazı kırpılsa dahi kaynak bulunur.",
          },
          {
            q: "Müşterilerimin özel bir program kurması gerekiyor mu?",
            a: "Hayır. İndirilen dosya standart bir PDF'tir; telefon, tablet ve bilgisayarlardaki mevcut PDF okuyucularla anında açılır.",
          },
        ]
      : [
          {
            q: "Does ShieldDRM change my original PDF quality or layout?",
            a: "Never. Your master PDF stays completely untouched. Only buyer copies receive a subtle personal stamp on download.",
          },
          {
            q: "What if someone wipes PDF metadata before leaking the file?",
            a: "ShieldDRM embeds invisible page-level traces independently of metadata, so leaks remain traceable even after scrubbing.",
          },
          {
            q: "Do my customers need any special reader app?",
            a: "No. Every downloaded copy is a standard PDF that opens natively on phones, tablets, and desktops.",
          },
        ];

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#132A20]">
      {/* Editorial Top Header */}
      <header className="sticky top-0 z-40 border-b border-[#DFE8E1] bg-[#FAFBF9]/92 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F3D2E] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="font-semibold text-base tracking-tight text-[#0F3D2E]">
              ShieldDRM
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#435E52]">
            <a href="#how" className="hover:text-[#0F3D2E] transition-colors">
              {lang === "tr" ? "Nasıl Çalışır?" : "How It Works"}
            </a>
            <a href="#learn-more" className="hover:text-[#0F3D2E] transition-colors">
              {lang === "tr" ? "Daha Fazla Bilgi" : "Learn More"}
            </a>
            <a href="#pricing" className="hover:text-[#0F3D2E] transition-colors">
              {lang === "tr" ? "Ücretlendirme" : "Pricing"}
            </a>
            <a href="#faq" className="hover:text-[#0F3D2E] transition-colors">
              {lang === "tr" ? "SSS" : "FAQ"}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle compact lang={lang} />
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D4E1D8] bg-white hover:bg-[#F3F8F4] text-xs font-semibold text-[#0F3D2E]"
              title="TR / EN"
            >
              <Globe className="w-3.5 h-3.5 text-[#2D7A5E]" />
              {lang.toUpperCase()}
            </button>
            <Link
              href="/login"
              className="text-sm font-medium text-[#2A473B] hover:text-[#0F3D2E] px-3 py-2"
            >
              {lang === "tr" ? "Oturum Aç" : "Sign In"}
            </Link>
            <Link
              href="/login?mode=register"
              className="text-sm font-medium px-4 py-2 rounded-lg bg-[#0F3D2E] hover:bg-[#16523E] text-white transition-colors"
            >
              {lang === "tr" ? "Hesap Aç" : "Sign Up"}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero: Crisp Headline + Full Visual Branching Stage */}
      <section className="max-w-6xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-20 space-y-10">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EEF6F0] border border-[#CFE2D5] text-[#1D5B45] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {lang === "tr"
              ? "Dijital Eserler İçin Görünmez Filigran & Cihaz Koruması"
              : "Invisible Watermarking & Device Protection for Digital Files"}
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-tight text-[#0F3D2E] leading-[1.08]">
            {lang === "tr" ? (
              <>
                Tek PDF yükleyin.{" "}
                <span className="text-[#2D7A5E] font-normal italic">
                  Her kopyanın izini sürün.
                </span>
              </>
            ) : (
              <>
                Upload one PDF.{" "}
                <span className="text-[#2D7A5E] font-normal italic">
                  Trace every single copy.
                </span>
              </>
            )}
          </h1>

          <p className="text-base sm:text-lg text-[#476156] max-w-2xl mx-auto leading-relaxed">
            {lang === "tr"
              ? "Her alıcıya otomatik kişiselleştirilmiş kopya üretin, cihaz sayısını sınırlayın ve sızan bir sayfayı saniyeler içinde kimin paylaştığını görün."
              : "Deliver a uniquely marked copy to every buyer, enforce device limits, and pinpoint the exact source of any leaked page in seconds."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={demoLoading}
              onClick={handleInstantDemo}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-70 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {demoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              {lang === "tr"
                ? "Tek Tıkla Canlı Demo Dene"
                : "Try One-Click Live Demo"}
            </button>

            <Link
              href="/login?mode=register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-[#C6D6CB] bg-white hover:bg-[#F3F8F4] text-[#0F3D2E] text-sm font-semibold transition-colors"
            >
              {lang === "tr" ? "Ücretsiz Hesap Aç" : "Create Free Account"}
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="#learn-more"
              className="text-sm font-medium text-[#2D6A4F] hover:text-[#0F3D2E] px-3 py-2"
            >
              {lang === "tr" ? "Daha Fazla Bilgi ↓" : "Learn More ↓"}
            </a>
          </div>

          {demoError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2 inline-block">
              {demoError}
            </p>
          )}
        </div>

        {/* FULL VISUAL INTELLIGENCE STAGE (1 Document -> 5 Copies -> Leaked Page) */}
        <DocumentBranchingStage lang={lang} />
      </section>

      {/* 3 Simple Steps */}
      <section id="how" className="border-y border-[#DFE8E1] bg-white py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {(lang === "tr"
              ? [
                  {
                    num: "01",
                    title: "Dosyanızı Yükleyin",
                    desc: "Orijinal PDF'inizi bir kez yükleyin ve maksimum cihaz sayısını seçin.",
                  },
                  {
                    num: "02",
                    title: "Müşteriye Gönderin",
                    desc: "Alıcı kendi bağlantısından indirirken kopyası adına özel izle damgalanır.",
                  },
                  {
                    num: "03",
                    title: "Sızıntıyı Yakalayın",
                    desc: "Şüpheli PDF'i panele bırakın; kimin indirdiğini görüp tek tıkla erişimi kapatın.",
                  },
                ]
              : [
                  {
                    num: "01",
                    title: "Upload Your PDF",
                    desc: "Upload your master PDF once and choose the allowed device count.",
                  },
                  {
                    num: "02",
                    title: "Send to Buyers",
                    desc: "Each buyer downloads a uniquely stamped copy from their personal link.",
                  },
                  {
                    num: "03",
                    title: "Trace & Revoke",
                    desc: "Drop any leaked PDF to pinpoint the buyer and disable access in one click.",
                  },
                ]
            ).map((step) => (
              <div key={step.num} className="border-t-2 border-[#0F3D2E] pt-5">
                <span className="font-mono text-xs font-bold text-[#2D7A5E]">
                  {step.num}
                </span>
                <h2 className="mt-2 text-lg font-semibold text-[#0F3D2E]">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-sm text-[#4B665A] leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Learn More — Visual Feature Micro-Diagrams */}
      <section id="learn-more" className="max-w-6xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#0F3D2E] tracking-tight">
            {lang === "tr"
              ? "Karmaşık yazı değil, net koruma"
              : "Clear protection at a single glance"}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#4B665A]">
            {lang === "tr"
              ? "İçerik üreticilerinin dijital ürünlerini korumak için ihtiyaç duyduğu üç temel kalkan."
              : "The three essential shields creators need to protect digital products."}
          </p>
        </div>

        <VisualFeatureStrip lang={lang} />
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-[#DFE8E1] bg-white py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#0F3D2E] tracking-tight">
                {lang === "tr"
                  ? "Şeffaf ve basit ücretlendirme"
                  : "Simple, transparent pricing"}
              </h2>
              <p className="mt-2 text-sm text-[#4B665A]">
                {lang === "tr"
                  ? "Ücretsiz başlayın, satışlarınız büyüdükçe planınızı yükseltin."
                  : "Start free and upgrade as your catalog grows."}
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-lg bg-[#F1F6F3] border border-[#DCE5DE] w-fit">
              <button
                type="button"
                onClick={() => setYearly(false)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  !yearly ? "bg-white text-[#0F3D2E] shadow-sm" : "text-[#516C60]"
                }`}
              >
                {lang === "tr" ? "Aylık" : "Monthly"}
              </button>
              <button
                type="button"
                onClick={() => setYearly(true)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                  yearly ? "bg-white text-[#0F3D2E] shadow-sm" : "text-[#516C60]"
                }`}
              >
                {lang === "tr" ? "Yıllık" : "Yearly"}
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E0F2E9] text-[#0F3D2E]">
                  {lang === "tr" ? "%20 indirim" : "Save 20%"}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tiers.map((tier) => (
              <div
                key={tier.id}
                className={`p-7 rounded-xl border flex flex-col justify-between ${
                  tier.popular
                    ? "border-[#0F3D2E] bg-[#F5FAF7] shadow-sm"
                    : "border-[#DFE8E1] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-[#0F3D2E]">
                      {tier.name}
                    </h3>
                    {tier.popular && (
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0F3D2E] text-white">
                        {lang === "tr" ? "Önerilen" : "Popular"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-[#546E62]">{tier.tagline}</p>

                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="text-3xl font-semibold text-[#0F3D2E]">
                      {yearly ? tier.yearly : tier.monthly}
                    </span>
                    <span className="text-xs text-[#546E62]">{tier.period}</span>
                  </div>

                  <ul className="mt-6 space-y-2.5 text-sm text-[#324D40]">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#1E7A56] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={`/login?mode=register&plan=${tier.id}`}
                  className={`mt-8 w-full py-2.5 rounded-lg text-sm font-medium text-center transition-colors ${
                    tier.popular
                      ? "bg-[#0F3D2E] hover:bg-[#16523E] text-white"
                      : "border border-[#C6D6CB] hover:bg-[#F3F8F4] text-[#0F3D2E]"
                  }`}
                >
                  {tier.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-6 py-20">
        <h2 className="text-2xl font-semibold text-[#0F3D2E] mb-8">
          {lang === "tr" ? "Sık sorulan sorular" : "Frequently asked questions"}
        </h2>
        <div className="divide-y divide-[#DFE8E1] border-y border-[#DFE8E1]">
          {faqs.map((item, idx) => (
            <div key={item.q} className="py-4">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between text-left text-sm font-medium text-[#0F3D2E]"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#4B665A] transition-transform ${
                    openFaq === idx ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-2.5 text-sm text-[#4B665A] leading-relaxed">
                  {item.a}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#DFE8E1] bg-white py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5B7569]">
          <div className="flex items-center gap-2 font-semibold text-[#0F3D2E]">
            <ShieldCheck className="w-4 h-4" />
            <span>ShieldDRM</span>
            <span className="font-normal text-[#5B7569]">
              —{" "}
              {lang === "tr"
                ? "Dijital emeğiniz için sade ve görünmez koruma."
                : "Simple, invisible protection for digital creators."}
            </span>
          </div>
          <span>© 2026 ShieldDRM</span>
        </div>
      </footer>
    </div>
  );
}
