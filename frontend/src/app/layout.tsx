import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ShieldDRM | Dijital Ürün Koruma & Sızıntı Tespit Platformu",
  description:
    "PDF ve dijital ürünleriniz için kişiye özel görünmez filigran, cihaz limiti kontrolü ve anında sızıntı kaynağı tespiti.",
};

const themeInitScript = `
(function() {
  try {
    if (localStorage.getItem('shielddrm_theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${inter.className} min-h-screen antialiased bg-[#FAFBF9] text-[#132A20] transition-colors duration-200`}
      >
        <ThemeProvider>
          <I18nProvider>{children}</I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
