"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TourStop {
  key: string;
  shortTitle: string;
  title: string;
  pathSuffix: string;
  description: string;
  tip: string;
}

const TOUR_STOPS: TourStop[] = [
  {
    key: "overview",
    shortTitle: "Ringkasan",
    title: "1. Ringkasan Event",
    pathSuffix: "",
    description:
      "Halaman utama panitia. Di sini terlihat status event, PIN Juri (DEMO26), jumlah jenjang/peserta/juri, serta akses cepat seluruh modul.",
    tip: "Klik 'Lanjut' untuk menjelajahi setiap menu secara berurutan.",
  },
  {
    key: "categories",
    shortTitle: "Jenjang",
    title: "2. Jenjang / Divisi",
    pathSuffix: "/categories",
    description:
      "Pisahkan SD, SMA/SMK (format Rubrikasi), dan Futsal Cup (format Bracket) agar nilai, rubrik, dan peringkat tidak pernah tercampur.",
    tip: "Format lomba tiap jenjang bisa diubah kapan saja lewat tombol Edit.",
  },
  {
    key: "participants",
    shortTitle: "Peserta",
    title: "3. Daftar Peserta",
    pathSuffix: "/participants",
    description:
      "Setiap tim memiliki No. Urut unik (SD-01..SD-06, SMA-01..SMA-04, F-01..F-04). Di portal juri, nama sekolah disembunyikan agar penilaian objektif.",
    tip: "Data tidak bisa diubah pada mode demo ini (Read-Only).",
  },
  {
    key: "judges",
    shortTitle: "Master Juri",
    title: "4. Master Juri",
    pathSuffix: "/judges",
    description:
      "Tugaskan juri langsung ke kriteria spesifik (mis. Kapten Budi → SD: Gerakan di Tempat) serta izin Pengawas Penalti, Timekeeper, dan Wasit Bracket.",
    tip: "Hanya juri yang terdaftar di sini yang bisa masuk ke /juri.",
  },
  {
    key: "rubric",
    shortTitle: "Rubrikasi",
    title: "5. Modul Rubrikasi (Rubrik & Bobot)",
    pathSuffix: "/rubric",
    description:
      "Rubrik kombinasi AVG (Gerakan di Tempat) dan SUM (Variasi & Formasi), tipe tombol predikat (Tiered), auto-save, dan duplikasi lintas jenjang.",
    tip: "Coba pindah tab jenjang di bagian atas untuk melihat rubrik SMA/SMK.",
  },
  {
    key: "timer",
    shortTitle: "Timer",
    title: "6. Timer Lapangan & Penalti",
    pathSuffix: "/timer?tab=live",
    description:
      "Stopwatch dark broadcast mode Segmen (PBB → Variasi Formasi), pause transisi, carry-over sisa waktu, dan hitung denda otomatis ke PenaltyLog.",
    tip: "Klik Mulai / Pause untuk mencoba tampilannya (tanpa menyimpan ke DB).",
  },
  {
    key: "bracket",
    shortTitle: "Turnamen",
    title: "7. Turnamen, Liga & Bracket",
    pathSuffix: "/bracket",
    description:
      "Pilih 1 format per jenjang (Gugur Langsung, Liga Round-Robin, atau Fase Grup → Gugur). Bagi grup acak/manual, buat jadwal Round-Robin otomatis, pantau klasemen poin & selisih gol real-time, auto-advance A1 vs B2 ke bagan gugur, hingga banner podium juara.",
    tip: "Pilih jenjang 'Futsal Cup' untuk melihat Fase Grup (Grup A & B) lengkap dengan klasemen serta bagan gugur menuju podium.",
  },
  {
    key: "live-recap",
    shortTitle: "Monitor Live",
    title: "8. Monitor Nilai Live & Prediksi",
    pathSuffix: "/live-recap",
    description:
      "Khusus panitia! Pantau langsung skor masuk, SUM/AVG per kriteria, log penalti, dan prediksi juara. Klik baris peserta untuk rincian tanpa kolom strip kosong.",
    tip: "Halaman ini otomatis refresh setiap 10 detik saat lomba asli.",
  },
  {
    key: "awards",
    shortTitle: "Juara",
    title: "9. Juara, Favorit & Suporter",
    pathSuffix: "/awards",
    description:
      "Racik aturan Juara & Peringkat kustom per jenjang (Umum, Utama, Harapan, Vafor) sekaligus Kategori Favorit Like IG (Pasukan Terfavorit & Danton Terfavorit) dan Klasemen Best Supporter otomatis dari tiket lunas.",
    tip: "Aturan juara dapat diduplikasi lintas jenjang, dan daftar Favorit serta Best Supporter langsung siap masuk Berita Acara.",
  },
  {
    key: "leaderboard-settings",
    shortTitle: "Leaderboard",
    title: "10. Atur Leaderboard & Proyektor",
    pathSuffix: "/leaderboard-settings",
    description:
      "Buka/tutup klasemen publik kapan saja, jadwalkan waktu rilis otomatis, dan buka Mode Proyektor 16:9 yang rapi untuk layar LED atau panggung.",
    tip: "Saat dikunci panitia, penonton tidak bisa melihat peringkat sementara.",
  },
  {
    key: "certificates",
    shortTitle: "E-Sertifikat",
    title: "11. E-Sertifikat Otomatis",
    pathSuffix: "/certificates",
    description:
      "Unggah desain sertifikat sendiri, geser variabel nama, gelar juara, dan QR code verifikasi langsung di editor, lalu unduh satuan PDF/PNG atau massal (.ZIP).",
    tip: "Semua render dilakukan di browser sehingga tidak membebani server.",
  },
  {
    key: "reports",
    shortTitle: "Berita Acara",
    title: "12. Berita Acara & Link Rekap Privat",
    pathSuffix: "/reports?tab=recap",
    description:
      "Cetak Berita Acara resmi A4, export Excel (.xlsx), atau salin Link Rekap Privat unik untuk masing-masing sekolah (/rekap/[token], otomatis noindex).",
    tip: "Coba klik ikon Preview (panah kotak) di salah satu peserta SD!",
  },
  {
    key: "ticketing",
    shortTitle: "Tiket & Gate",
    title: "13. Tiket Suporter & QR Gate",
    pathSuffix: "/ticketing",
    description:
      "Kelola kategori tiket, verifikasi bukti transfer suporter ke rekening/QRIS panitia, kirim E-Ticket ber-QR unik lewat WhatsApp, dan scan check-in gerbang anti-tiket ganda.",
    tip: "Klasemen Best Supporter otomatis tampil terpusat di menu Juara & Peringkat.",
  },
  {
    key: "protests",
    shortTitle: "Kotak Protes",
    title: "14. Kotak Protes Digital",
    pathSuffix: "/protests",
    description:
      "Aktifkan jendela klaim/protes berbatas waktu agar PJ sekolah bisa mengirim klarifikasi langsung dari link rekap privat beserta bukti & balasan resmi panitia.",
    tip: "Tersedia saklar terpisah dari penjualan tiket sehingga fleksibel dipakai.",
  },
];

function SoundWave({ active }: { active: boolean }) {
  const heights = ["h-2", "h-3.5", "h-4", "h-3", "h-2"];
  const delays = ["0ms", "120ms", "240ms", "90ms", "180ms"];
  return (
    <span
      className="flex h-4 w-5 shrink-0 items-center justify-center gap-[2px]"
      aria-hidden="true"
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className={cn(
            "w-[2.5px] rounded-full transition-colors duration-200",
            active
              ? "bg-emerald-400"
              : "h-[3px] bg-slate-500",
            active ? h : undefined
          )}
          style={
            active
              ? {
                  animation: "pointku-wave 0.9s ease-in-out infinite",
                  animationDelay: delays[i],
                }
              : undefined
          }
        />
      ))}
    </span>
  );
}

export function DemoLiveTour({ eventId }: { eventId: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [closed, setClosed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAudio, setAutoAudio] = useState(true);
  const [showHints, setShowHints] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const basePath = `/events/${eventId}`;

  const activeIdx = Math.max(
    0,
    TOUR_STOPS.findIndex((stop) => {
      const stopPath = stop.pathSuffix.split("?")[0];
      if (!stopPath) return pathname === basePath;
      return pathname === `${basePath}${stopPath}`;
    })
  );
  const current = TOUR_STOPS[activeIdx];
  const audioSrc = `/demo-audio/tour-${current.key}.mp3`;
  const progressPct = Math.round(((activeIdx + 1) / TOUR_STOPS.length) * 100);

  // Auto-play narrator on step change
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;

    if (autoAudio && !closed) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [audioSrc, autoAudio, closed]);

  function toggleAudio() {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }

  function goToStop(idx: number) {
    const safeIdx = Math.min(Math.max(0, idx), TOUR_STOPS.length - 1);
    const stop = TOUR_STOPS[safeIdx];
    setExpanded(false);
    setShowHints(false);
    router.push(`${basePath}${stop.pathSuffix}`);
  }

  if (closed) {
    return (
      <div className="no-print fixed top-3 left-1/2 z-50 -translate-x-1/2">
        <button
          type="button"
          onClick={() => setClosed(false)}
          className="inline-flex items-center gap-2 rounded-full bg-slate-950/95 px-4 py-1.5 text-xs font-semibold text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md transition-transform hover:scale-[1.03]"
        >
          <SoundWave active={false} />
          Buka Tur ({activeIdx + 1}/{TOUR_STOPS.length})
        </button>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @keyframes pointku-wave {
          0%, 100% { transform: scaleY(0.35); }
          50% { transform: scaleY(1); }
        }
      `}</style>

      <audio
        ref={audioRef}
        src={audioSrc}
        preload="none"
        onEnded={() => {
          setIsPlaying(false);
          setExpanded(true);
        }}
        onPause={() => setIsPlaying(false)}
      />

      <aside
        aria-label="Dynamic Island Panduan Live Demo"
        className={cn(
          "no-print fixed top-3 left-1/2 z-50 -translate-x-1/2 overflow-hidden bg-slate-950/95 text-white shadow-[0_12px_40px_rgba(2,6,23,0.45)] ring-1 ring-white/15 backdrop-blur-md transition-[width,border-radius,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          expanded
            ? "w-[min(430px,calc(100vw-1.5rem))] rounded-3xl"
            : "w-auto max-w-[calc(100vw-1.5rem)] rounded-full"
        )}
      >
        {/* Subtle progress bar across top when expanded */}
        {expanded ? (
          <div className="h-[3px] w-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#3B82F6] via-emerald-400 to-[#D6000D] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        ) : null}

        {/* Compact Dynamic Island Pill Row */}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              setShowHints(false);
              setExpanded((v) => !v);
            }}
            className="flex min-w-0 items-center gap-2.5 text-left"
            title={expanded ? "Kecilkan keterangan" : "Lihat keterangan langkah"}
          >
            <SoundWave active={isPlaying} />
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200">
                {activeIdx + 1}/{TOUR_STOPS.length}
              </span>
              <span className="truncate text-xs font-semibold text-white">
                {current.shortTitle}
              </span>
            </div>
            {expanded ? (
              <ChevronUp className="size-3.5 shrink-0 text-slate-400" />
            ) : (
              <ChevronDown className="size-3.5 shrink-0 text-slate-400" />
            )}
          </button>

          <div className="flex shrink-0 items-center gap-1 border-l border-white/10 pl-2">
            <button
              type="button"
              onClick={toggleAudio}
              aria-label={isPlaying ? "Jeda suara pemandu" : "Putar suara pemandu"}
              className={cn(
                "flex size-7 items-center justify-center rounded-full transition-colors",
                isPlaying
                  ? "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              )}
            >
              {isPlaying ? (
                <Pause className="size-3.5" />
              ) : (
                <Play className="size-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => goToStop(activeIdx - 1)}
              disabled={activeIdx === 0}
              aria-label="Langkah sebelumnya"
              className="flex size-7 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30"
            >
              <ArrowLeft className="size-3.5" />
            </button>

            {activeIdx < TOUR_STOPS.length - 1 ? (
              <button
                type="button"
                onClick={() => goToStop(activeIdx + 1)}
                aria-label="Langkah berikutnya"
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#2B468B] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#3A5BB0]"
              >
                Lanjut
                <ArrowRight className="size-3" />
              </button>
            ) : (
              <a
                href="/demo/juri"
                aria-label="Lanjut ke Demo Juri"
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#D6000D] px-2.5 text-[11px] font-semibold text-white hover:bg-[#B5000B]"
              >
                Juri
                <ArrowRight className="size-3" />
              </a>
            )}

            <button
              type="button"
              onClick={() => setClosed(true)}
              aria-label="Sembunyikan tur"
              className="flex size-7 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Expanded Details Panel with smooth reveal animation */}
        <div
          className={cn(
            "grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            expanded
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          )}
        >
          <div className="overflow-hidden">
          <div className="space-y-3 border-t border-white/10 px-4 pt-3 pb-3.5">
            <div>
              <h3 className="text-sm font-bold text-white">{current.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {current.description}
              </p>
            </div>

            <p className="rounded-xl bg-white/5 px-3 py-2 text-[11px] text-amber-200 ring-1 ring-white/10">
              💡 {current.tip}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setAutoAudio((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                  autoAudio
                    ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                    : "bg-white/5 text-slate-400 hover:text-white"
                )}
              >
                {autoAudio ? (
                  <Volume2 className="size-3.5" />
                ) : (
                  <VolumeX className="size-3.5" />
                )}
                Auto-Suara: {autoAudio ? "ON" : "OFF"}
              </button>

              {activeIdx < TOUR_STOPS.length - 1 ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 gap-1 rounded-full bg-[#2B468B] px-3 text-[11px] text-white hover:bg-[#3A5BB0]"
                  onClick={() => goToStop(activeIdx + 1)}
                >
                  Lanjut: {TOUR_STOPS[activeIdx + 1].shortTitle}
                  <ArrowRight className="size-3" />
                </Button>
              ) : (
                <Button
                  asChild
                  size="sm"
                  className="h-7 gap-1 rounded-full bg-[#D6000D] px-3 text-[11px] text-white hover:bg-[#B5000B]"
                >
                  <a href="/demo/juri">
                    Lanjut ke Demo Juri
                    <ArrowRight className="size-3" />
                  </a>
                </Button>
              )}
            </div>
          </div>
          </div>
        </div>
      </aside>

      {/* First-visit floating button guide */}
      {showHints && !expanded ? (
        <div className="no-print pointer-events-none fixed top-[3.6rem] left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900/90 px-3 py-1 text-[10px] font-medium text-slate-200 shadow-lg ring-1 ring-white/10 backdrop-blur-sm sm:gap-2">
          <span>↑ Ketuk judul untuk detail</span>
          <span className="hidden text-white/30 sm:inline">·</span>
          <span className="hidden sm:inline">Putar/jeda suara</span>
          <span className="text-white/30">·</span>
          <span className="font-semibold text-sky-300">
            <span className="sm:hidden">Lanjut →</span>
            <span className="hidden sm:inline">
              Klik &ldquo;Lanjut&rdquo; untuk halaman berikutnya
            </span>
          </span>
        </div>
      ) : null}
    </>
  );
}
