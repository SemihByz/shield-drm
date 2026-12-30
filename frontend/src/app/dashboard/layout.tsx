"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Code2,
  FileSearch,
  Globe,
  Home,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { api, clearToken, getToken } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";
import type { User } from "@/types";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      href: "/dashboard",
      label: lang === "tr" ? "Genel Bakış" : "Overview",
      hint: lang === "tr" ? "Özet ve son hareketler" : "Summary & recent activity",
      icon: Home,
    },
    {
      href: "/dashboard/products",
      label: lang === "tr" ? "Ürünlerim & PDF" : "My Products",
      hint: lang === "tr" ? "PDF yükle, cihaz limiti seç" : "Upload PDFs & device limits",
      icon: Package,
    },
    {
      href: "/dashboard/licenses",
      label: lang === "tr" ? "Müşteriler & Erişim" : "Customers & Access",
      hint: lang === "tr" ? "Teslimat linki, cihazlar, iptal" : "Links, devices & revoke",
      icon: Users,
    },
    {
      href: "/dashboard/logs",
      label: lang === "tr" ? "Sızıntı Kontrolü" : "Leak Inspector",
      hint: lang === "tr" ? "PDF tara & indirme geçmişi" : "Scan PDFs & download logs",
      icon: FileSearch,
    },
  ];

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    api
      .getMe()
      .then(setUser)
      .catch(() => {
        clearToken();
        router.replace("/login");
      });
  }, [router]);

  function handleLogout() {
    clearToken();
    router.push("/login");
  }

  function isActive(href: string) {
    const cleanPath = pathname.replace(/\/$/, "");
    if (href === "/dashboard") return cleanPath.endsWith("/dashboard");
    return cleanPath.endsWith(href);
  }

  const initials = user?.full_name
    ? user.full_name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "SD";

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        {/* Brand */}
        <div className="px-4 py-5 border-b border-[#E2EAE4] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0F3D2E] text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F3D2E] leading-none">
                ShieldDRM
              </p>
              <p className="text-[11px] text-[#5B7266] mt-0.5">
                {lang === "tr" ? "Koruma Paneli" : "Protection Workspace"}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 text-[#4B665A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-start gap-3 px-3.5 py-2.5 rounded-xl transition-colors ${
                  active
                    ? "bg-[#0F3D2E] text-white shadow-sm"
                    : "text-[#3D574B] hover:bg-[#E7F0EA] hover:text-[#0F3D2E]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight">
                    {item.label}
                  </p>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      active ? "text-[#BBF7D0]/90" : "text-[#6A8276]"
                    }`}
                  >
                    {item.hint}
                  </p>
                </div>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Area: Developer / Language / Profile / Logout */}
      <div className="p-3 border-t border-[#E2EAE4] space-y-2">
        <Link
          href="/dashboard/developer"
          onClick={() => setMobileOpen(false)}
          className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
            isActive("/dashboard/developer")
              ? "bg-[#DFEFE5] text-[#0F3D2E] font-semibold"
              : "text-[#587266] hover:bg-[#E8F1EB] hover:text-[#0F3D2E]"
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          {lang === "tr" ? "Geliştirici / API Araçları" : "Developer / API Tools"}
        </Link>

        <ThemeToggle lang={lang} />

        <button
          type="button"
          onClick={toggleLang}
          className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-medium text-[#587266] hover:bg-[#E8F1EB] hover:text-[#0F3D2E] transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Globe className="w-3.5 h-3.5" />
            {lang === "tr" ? "Dil / Language" : "Language"}
          </span>
          <span className="px-2 py-0.5 rounded bg-white border border-[#D4E1D8] text-[10px] font-bold text-[#0F3D2E]">
            {lang.toUpperCase()}
          </span>
        </button>

        {user && (
          <div className="p-3 rounded-xl bg-white border border-[#E2EAE4] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#E0F2E9] text-[#0F3D2E] text-xs font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#132A20] truncate">
                {user.full_name}
              </p>
              <p className="text-[11px] text-[#61786C] truncate">{user.email}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          {lang === "tr" ? "Oturumu Kapat" : "Sign Out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white text-[#132A20] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden h-14 px-4 border-b border-[#E2EAE4] bg-[#F4F7F5] flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2 font-semibold text-[#0F3D2E]">
          <ShieldCheck className="w-5 h-5" />
          <span>ShieldDRM</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact lang={lang} />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-[#0F3D2E] hover:bg-[#E7F0EA]"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="w-72 bg-[#F4F7F5] h-full shadow-2xl border-r border-[#E2EAE4]">
            {sidebarContent}
          </div>
          <div
            className="flex-1 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Desktop Sage Sidebar (Panel A) */}
      <aside className="hidden md:flex w-68 lg:w-72 shrink-0 bg-[#F4F7F5] border-r border-[#E2EAE4] sticky top-0 h-screen">
        <div className="w-full">{sidebarContent}</div>
      </aside>

      {/* Pure White Airy Main Content */}
      <main className="flex-1 min-w-0 bg-white overflow-y-auto p-6 sm:p-8 lg:p-10">
        {children}
      </main>
    </div>
  );
}
