"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { api, setToken } from "@/lib/api";

export default function DemoRedirectPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .demoLogin()
      .then(({ access_token }) => {
        setToken(access_token);
        router.replace("/dashboard");
      })
      .catch(() => {
        setError(
          "Canlı demo sunucusu hazırlanıyor. Giriş sayfasına yönlendiriliyorsunuz..."
        );
        setTimeout(() => router.replace("/login"), 2000);
      });
  }, [router]);

  return (
    <div className="min-h-screen bg-[#FAFBF9] text-[#0F3D2E] flex flex-col items-center justify-center p-6 gap-4">
      <div className="w-11 h-11 rounded-xl bg-[#0F3D2E] text-white flex items-center justify-center">
        <ShieldCheck className="w-6 h-6" />
      </div>
      <div className="flex items-center gap-2 text-sm font-medium">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>{error || "Canlı Demo oturumu hazırlanıyor..."}</span>
      </div>
    </div>
  );
}
