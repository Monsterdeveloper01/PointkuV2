import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  ClipboardCheck,
  FileText,
  FolderTree,
  GitFork,
  MessageSquareWarning,
  ScrollText,
  Settings2,
  ShieldCheck,
  Ticket,
  Timer,
  UserCheck,
  Users,
  Volume2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Live Demo Interaktif",
  description:
    "Jelajahi langsung dashboard asli PointKu dan Portal Dewan Juri (Read-Only) lengkap dengan panduan suara otomatis.",
  alternates: {
    canonical: "https://pointku.my.id/demo",
  },
  openGraph: {
    title: "Live Demo Interaktif | PointKu",
    description:
      "Masuk ke dashboard asli PointKu dengan data lengkap & panduan suara otomatis — pilih modul yang ingin langsung dicoba.",
    url: "https://pointku.my.id/demo",
    type: "website",
    locale: "id_ID",
  },
};

const DEMO_HIGHLIGHTS = [
  {
    step: "overview",
    icon: FolderTree,
    label: "1. Ringkasan Event",
    desc: "Overview event, PIN juri, dan status seluruh modul aktif.",
  },
  {
    step: "categories",
    icon: FolderTree,
    label: "2. Jenjang / Divisi",
    desc: "Pemisahan divisi SD, SMA/SMK, dan Futsal Cup agar tidak tercampur.",
  },
  {
    step: "participants",
    icon: Users,
    label: "3. Daftar Peserta",
    desc: "Nomor urut unik dan mode penilaian blind judging di portal juri.",
  },
  {
    step: "judges",
    icon: UserCheck,
    label: "4. Master Juri",
    desc: "Penugasan per kriteria, Pengawas Penalti, Timekeeper & Petugas Gate.",
  },
  {
    step: "rubric",
    icon: ClipboardCheck,
    label: "5. Rubrik SUM / AVG",
    desc: "Auto-save, tombol predikat ramah jempol & duplikasi lintas jenjang.",
  },
  {
    step: "timer",
    icon: Timer,
    label: "6. Timer Lapangan",
    desc: "Chronograph gelap mode segmen, pause transisi & penalti otomatis.",
  },
  {
    step: "bracket",
    icon: GitFork,
    label: "7. Turnamen, Liga & Bracket",
    desc: "Gugur Langsung, Liga Round-Robin, Fase Grup → Gugur, klasemen & podium otomatis.",
  },
  {
    step: "live-recap",
    icon: Activity,
    label: "8. Monitor Nilai Live",
    desc: "Pantau skor masuk, SUM/AVG kriteria & rincian juri real-time.",
  },
  {
    step: "awards",
    icon: Award,
    label: "9. Juara, Vote Favorit (Like IG) & Suporter",
    desc: "Juara & peringkat kustom, Like IG (Pasukan/Danton Terfavorit) & Best Supporter otomatis.",
  },
  {
    step: "leaderboard-settings",
    icon: Settings2,
    label: "10. Atur Leaderboard",
    desc: "Kontrol akses publik, jadwal rilis otomatis & Mode Proyektor 16:9.",
  },
  {
    step: "certificates",
    icon: ScrollText,
    label: "11. E-Sertifikat Otomatis",
    desc: "Editor drag & drop ber-QR verifikasi dengan unduh massal .ZIP.",
  },
  {
    step: "reports",
    icon: FileText,
    label: "12. Berita Acara & Rekap",
    desc: "Cetak PDF A4, Export Excel (.xlsx) & Link Rekap Privat sekolah.",
  },
  {
    step: "ticketing",
    icon: Ticket,
    label: "13. Tiket Suporter & QR Gate",
    desc: "Verifikasi bukti bayar, E-Ticket QR download PNG & scan gerbang HP.",
  },
  {
    step: "protests",
    icon: MessageSquareWarning,
    label: "14. Kotak Protes Digital",
    desc: "Klaim berbatas waktu dari link rekap privat & balasan resmi panitia.",
  },
];

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 sm:py-16">
        {/* Hero */}
        <section className="mx-auto max-w-2xl space-y-4 text-center">
          <Badge
            variant="outline"
            className="gap-1.5 border-[#2B468B]/30 bg-[#EEF2FA] px-3 py-1 text-xs font-semibold text-[#2B468B]"
          >
            <Volume2 className="size-3.5" />
            Live Demo Asli + Panduan Suara Otomatis
          </Badge>

          <h1 className="text-3xl font-extrabold tracking-tight text-[#2B2F36] sm:text-4xl">
            Coba Langsung Dashboard PointKu dengan Data Lengkap
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Bukan replika atau gambar statis — Anda langsung masuk ke{" "}
            <strong>sistem asli PointKu</strong> dalam mode{" "}
            <strong>Read-Only</strong>. Bisa mulai dari awal atau{" "}
            <strong>klik langsung modul</strong> yang ingin Anda coba di bawah.
          </p>

          {status === "not-seeded" ? (
            <div className="mx-auto flex max-w-md items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-left text-xs text-amber-900">
              <AlertCircle className="size-4 shrink-0" />
              <span>
                Data contoh demo belum tersedia di database server. Jalankan{" "}
                <code className="rounded bg-white px-1 py-0.5 font-mono">
                  npx tsx prisma/seed-demo.ts
                </code>
                .
              </span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              asChild
              size="lg"
              className="gap-2 bg-[#2B468B] px-7 text-white shadow-sm hover:bg-[#233A73]"
            >
              <a href="/demo/demolive">
                Mulai Tour dari Awal
                <ArrowRight className="size-4" />
              </a>
            </Button>

            <Button
              asChild
              size="lg"
              variant="outline"
              className="gap-2 border-[#D6000D]/35 bg-white text-[#D6000D] hover:bg-red-50 hover:text-[#B5000B]"
            >
              <a href="/demo/juri">
                <UserCheck className="size-4" />
                Langsung Coba Demo Juri
              </a>
            </Button>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-600" />
            Tanpa perlu daftar akun · Aman (seluruh tombol simpan dinonaktifkan)
          </p>
        </section>

        {/* Direct Module Picker */}
        <section className="space-y-4">
          <div className="text-center">
            <h2 className="text-lg font-bold text-[#2B2F36]">
              Pilih Modul yang Ingin Langsung Dicoba
            </h2>
            <p className="text-xs text-muted-foreground">
              Klik kartu mana saja untuk langsung melompat ke halaman tersebut
              tanpa harus mendengarkan dari langkah 1.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.step}
                  href={`/demo/demolive?step=${item.step}`}
                  className="group block focus:outline-none"
                >
                  <Card className="h-full bg-white shadow-xs transition-all hover:border-[#2B468B]/40 hover:bg-[#EEF2FA]/30 hover:shadow-md">
                    <CardContent className="flex h-full items-start gap-3 p-4">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FA] text-[#2B468B] transition-colors group-hover:bg-[#2B468B] group-hover:text-white">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold text-[#2B2F36] group-hover:text-[#2B468B]">
                            {item.label}
                          </p>
                          <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#2B468B]" />
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {item.desc}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </a>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border bg-[#2B468B] px-6 py-7 text-center text-white sm:flex-row sm:text-left">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">
              Sudah yakin? Buat event asli Anda dalam 2 menit.
            </h2>
            <p className="text-xs text-white/80">
              Mulai dari Rp35.000 per event — sudah termasuk Modul Inti
              Penjurian, Timer, Penalti, Juara Kustom, Berita Acara A4 &amp;
              Link Rekap Privat.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              asChild
              variant="outline"
              size="sm"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20"
            >
              <Link href="/panduan">Baca Panduan</Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="gap-1.5 bg-white text-[#2B468B] hover:bg-white/90"
            >
              <Link href="/register">
                Buat Event Asli
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
