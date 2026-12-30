"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  Copy,
  FileSearch,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Package,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { api, clearToken, getToken } from "@/lib/api";
import type { User } from "@/types";

const navItems = [
  { href: "/dashboard", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/dashboard/products", label: "Ürünler & PDF", icon: Package },
  { href: "/dashboard/licenses", label: "Lisanslar & Cihazlar", icon: KeyRound },
  { href: "/dashboard/logs", label: "Loglar & Sızıntı Analizi", icon: FileSearch },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [copied, setCopied] = useState(false);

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

  function copyApiKey() {
    if (!user?.api_key) return;
    navigator.clipboard.writeText(user.api_key);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-slate-800 bg-[#0c1222] flex flex-col">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <span className="font-semibold tracking-tight text-white">
            ShieldDRM
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-800">
            <Link
              href="/demo"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-sky-400 hover:bg-sky-500/10 transition-colors"
            >
              <Terminal className="w-4 h-4" />
              Canlı Demo Ekranı
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          {user && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
              <p className="text-xs font-medium text-white truncate">
                {user.full_name}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
              <button
                type="button"
                onClick={copyApiKey}
                className="mt-2 w-full flex items-center justify-between px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 transition-colors"
                title="Satıcı X-API-Key kopyala"
              >
                <span className="truncate font-mono">
                  {user.api_key.slice(0, 14)}...
                </span>
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  );
}
