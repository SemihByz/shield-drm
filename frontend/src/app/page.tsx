import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldCheck,
  Terminal,
} from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#0b1120]/80 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-semibold text-lg tracking-tight">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <span>ShieldDRM</span>
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link
              href="/demo"
              className="text-slate-300 hover:text-white transition-colors"
            >
              Canlı Demo
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium transition-colors"
            >
              Satıcı Paneli
            </Link>
          </nav>
        </div>
      </header>

      <section className="flex-1 max-w-6xl mx-auto px-6 py-20 flex flex-col justify-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium w-fit mb-6">
          <Lock className="w-3.5 h-3.5" />
          HMAC-SHA256 Lisanslama & Adli Bilişim PDF Filigranlama
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white max-w-3xl leading-tight">
          Dijital Ürünlerinizi İzinsiz Paylaşıma ve Sızıntılara Karşı Koruyun
        </h1>
        <p className="mt-5 text-lg text-slate-400 max-w-2xl leading-relaxed">
          E-kitap, yazılım ve dijital şablonlarınız için donanım parmak izi
          (HWID) kilitli kriptografik lisanslar üretin. Her PDF indirmesinde
          bellek üzerinde görünür ve şifreli adli bilişim filigranı uygulayın.
        </p>

        <div className="mt-9 flex flex-wrap gap-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold transition-colors"
          >
            Satıcı Paneline Gir
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/demo"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-100 font-medium transition-colors"
          >
            <Terminal className="w-4 h-4 text-sky-400" />
            Canlı API & PDF Demo
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800">
            <KeyRound className="w-8 h-8 text-emerald-400 mb-4" />
            <h3 className="font-semibold text-white text-lg">
              Kriptografik Lisans API
            </h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              HMAC-SHA256 imzalı anahtarlar, ürün bazlı maksimum cihaz/IP limiti
              ve aşımda anında <code className="text-rose-400">403 Forbidden</code>{" "}
              engeli.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800">
            <FileCheck2 className="w-8 h-8 text-sky-400 mb-4" />
            <h3 className="font-semibold text-white text-lg">
              Dinamik PDF Filigranlama
            </h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Orijinal dosyayı bozmadan bellek içinde (<code className="text-sky-300">BytesIO</code>) her
              sayfaya yarı saydam alıcı bilgisi ve Fernet şifreli metadata gömme.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#0f1629] border border-slate-800">
            <ShieldCheck className="w-8 h-8 text-amber-400 mb-4" />
            <h3 className="font-semibold text-white text-lg">
              Tek Tıkla İptal & Sızıntı Analizi
            </h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Şüpheli bir sızıntıda tek tıkla lisansı iptal (Revoke) edin ve
              yakalanan PDF&apos;i Leak Inspector ile saniyeler içinde çözün.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
