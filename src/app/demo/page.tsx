import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { PointkuDemoTour } from "@/components/pointku-demo-tour";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Demo Interaktif",
  description:
    "Coba langsung alur lengkap PointKu dari pilih modul, rubrik bertingkat SUM/AVG, portal juri mode nomor urut, timer lapangan dengan carry-over, bracket sistem gugur, mode proyektor, hingga e-sertifikat dan link rekap privat.",
  alternates: {
    canonical: "https://pointku.my.id/demo",
  },
  openGraph: {
    title: "Demo Interaktif | PointKu",
    description:
      "Tur interaktif 8 langkah mencoba seluruh fitur penilaian lomba modern PointKu tanpa perlu daftar akun.",
    url: "https://pointku.my.id/demo",
    type: "website",
    locale: "id_ID",
  },
};

export default function DemoPage() {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero Header */}
        <section className="mx-auto max-w-3xl space-y-4 text-center">
          <Badge
            variant="outline"
            className="gap-1.5 border-[#2B468B]/30 bg-[#EEF2FA] px-3 py-1 text-xs font-semibold text-[#2B468B]"
          >
            <Sparkles className="size-3.5" />
            Demo Publik Tanpa Login
          </Badge>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#2B2F36] sm:text-4xl">
            Lihat &amp; Coba Semua Fitur PointKu dari Awal sampai Akhir
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Klik setiap langkah di bawah untuk merasakan tampilan asli PointKu —
            mulai dari pilih modul sesuai kebutuhan, input nilai juri di HP, timer
            lapangan dengan carry-over, bagan sistem gugur, proyektor 16:9,
            sampai Berita Acara &amp; Link Rekap Privat.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Button
              asChild
              size="lg"
              className="gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <a href="/demo/demolive">
                Masuk Live Demo Dashboard (Read-Only)
                <ArrowRight className="size-4" />
              </a>
            </Button>
          </div>
        </section>

        {/* Interactive 8-Step Tour */}
        <PointkuDemoTour />

        {/* Bottom CTA */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border bg-[#2B468B] px-6 py-8 text-center text-white sm:flex-row sm:text-left">
          <div className="space-y-1">
            <h2 className="text-xl font-bold">
              Siap dipakai untuk lomba Anda berikutnya?
            </h2>
            <p className="text-sm text-white/80">
              Buat akun gratis dan aktifkan Modul Inti Penjurian mulai dari
              Rp35.000 per event.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button
              asChild
              variant="outline"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20"
            >
              <Link href="/panduan">Baca Panduan</Link>
            </Button>
            <Button
              asChild
              className="gap-1.5 bg-white text-[#2B468B] hover:bg-white/90"
            >
              <Link href="/register">
                Buat Event Sekarang
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
