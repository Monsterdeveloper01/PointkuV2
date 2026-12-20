import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { USER_MANUAL_SECTIONS } from "@/data/user-manual";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panduan Pengguna",
  description:
    "Panduan lengkap penggunaan Pointku untuk panitia, dewan juri, pengawas penalti, dan wasit bracket turnamen.",
  alternates: {
    canonical: "/panduan",
  },
};

export default function UserManualPage() {
  const groups = ["Memulai", "Modul Aktif", "Portal & Laporan"] as const;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      {/* Hero Header */}
      <section className="border-b bg-white">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-10 sm:px-6 sm:py-12">
          <Badge
            variant="outline"
            className="gap-1.5 border-[#2B468B]/25 bg-[#EEF2FA] text-[#1E336B]"
          >
            <BookOpen className="size-3.5" />
            Dokumentasi &amp; Panduan Pengguna
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#2B2F36] sm:text-4xl">
            Panduan Lengkap PointKu
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Ikuti langkah ringkas di bawah ini untuk mengelola event, rubrik,
            bagan turnamen, portal juri, hingga cetak Berita Acara resmi.
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12">
        {/* Sticky Table of Contents */}
        <aside className="lg:col-span-3">
          <div className="sticky top-20 space-y-5 rounded-2xl border bg-white p-4 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Daftar Isi
            </p>
            {groups.map((group) => (
              <div key={group} className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2B468B]">
                  {group}
                </p>
                <ul className="space-y-1">
                  {USER_MANUAL_SECTIONS.filter((s) => s.category === group).map(
                    (sec) => (
                      <li key={sec.id}>
                        <a
                          href={`#${sec.id}`}
                          className="block rounded-md px-2 py-1 text-xs font-medium text-[#2B2F36]/80 transition-colors hover:bg-[#EEF2FA] hover:text-[#2B468B]"
                        >
                          {sec.title}
                        </a>
                      </li>
                    )
                  )}
                </ul>
              </div>
            ))}
          </div>
        </aside>

        {/* Manual Content */}
        <div className="space-y-6 lg:col-span-9">
          {USER_MANUAL_SECTIONS.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-24 rounded-2xl border bg-white p-6 shadow-xs sm:p-7"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[#2B2F36] sm:text-xl">
                      {sec.title}
                    </h2>
                    {sec.badge ? (
                      <Badge
                        variant="secondary"
                        className="bg-[#EEF2FA] text-[11px] text-[#1E336B]"
                      >
                        {sec.badge}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-sm text-muted-foreground">{sec.summary}</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {sec.steps.map((step, idx) => (
                  <div key={step.heading} className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#2B468B] text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold text-[#2B2F36]">
                        {step.heading}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {step.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {sec.tips && sec.tips.length > 0 ? (
                <div className="mt-5 rounded-xl border border-[#2B468B]/15 bg-[#F8FAFC] p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2B468B]">
                    <Lightbulb className="size-3.5 text-[#D6000D]" />
                    Tips Cepat
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {sec.tips.map((tip) => (
                      <li
                        key={tip}
                        className="flex items-start gap-2 text-xs leading-relaxed text-[#2B2F36]"
                      >
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ))}

          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#1F356E] p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-1">
              <h2 className="text-lg font-bold">Siap memulai event Anda?</h2>
              <p className="text-sm text-white/80">
                Daftar gratis, pilih modul sesuai kebutuhan, dan mulai penilaian
                hari ini.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                asChild
                variant="secondary"
                className="gap-1.5 bg-white text-[#1F356E] hover:bg-white/90"
              >
                <Link href="/register">
                  Buat Event · Mulai Rp50.000
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
