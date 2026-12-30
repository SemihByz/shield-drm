import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ShieldDRM | Dijital Ürün Koruma & Sızıntı Tespit Platformu",
  description:
    "PDF ve dijital ürünleriniz için kişiye özel görünmez filigran, cihaz limiti kontrolü ve anında sızıntı kaynağı tespiti.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className={`${inter.className} min-h-screen antialiased bg-[#FAFBF9] text-[#132A20]`}>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
