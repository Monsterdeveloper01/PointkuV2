"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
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
import { cn } from "@/lib/utils";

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
            active ? "bg-emerald-400" : "h-[3px] bg-slate-500",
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

export function DemoJudgeTour() {
  const pathname = usePathname();
  const isScorePage = pathname.startsWith("/juri/nilai/");

  const audioKey = isScorePage ? "juri-score" : "juri-picker";
  const audioSrc = `/demo-audio/${audioKey}.mp3`;
  const shortTitle = isScorePage ? "Form Nilai HP" : "Pilih No. Urut";
  const title = isScorePage
    ? "Demo Juri: Pengisian Nilai & Penalti Inline"
    : "Demo Juri: Pilih Peserta (Blind Mode)";
  const description = isScorePage
    ? "Ketuk tombol angka predikat atau geser slider — skor total otomatis terhitung. Draf tersimpan lokal jika sinyal putus, dan penalti bisa langsung dicatat di atas Catatan Juri."
    : "Nama sekolah disembunyikan & diurutkan sesuai nomor tampil agar penilaian objektif. Ketuk salah satu nomor urut untuk mencoba form nilai, atau buka tab Timer Lapangan / Skor Bracket.";
  const tip = isScorePage
    ? "Mode Demo (Read-Only): tombol simpan tidak mengubah data di server."
    : "Klik salah satu kartu No. Urut (mis. SD-01) untuk mendengar panduan form nilai.";

  const [expanded, setExpanded] = useState(false);
  const [closed, setClosed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [autoAudio, setAutoAudio] = useState(true);
  const [showHints, setShowHints] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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

  if (closed) {
    return (
      <div className="no-print fixed top-3 left-1/2 z-50 -translate-x-1/2">
        <button
          type="button"
          onClick={() => setClosed(false)}
          className="inline-flex items-center gap-2 rounded-full bg-slate-950/95 px-4 py-1.5 text-xs font-semibold text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md"
        >
          <SoundWave active={false} />
          Panduan Demo Juri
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
        aria-label="Dynamic Island Panduan Demo Juri"
        className={cn(
          "no-print fixed top-3 left-1/2 z-50 -translate-x-1/2 overflow-hidden bg-slate-950/95 text-white shadow-[0_12px_40px_rgba(2,6,23,0.45)] ring-1 ring-white/15 backdrop-blur-md transition-[width,border-radius] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          expanded
            ? "w-[min(420px,calc(100vw-1.5rem))] rounded-3xl"
            : "w-auto max-w-[calc(100vw-1.5rem)] rounded-full"
        )}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              setShowHints(false);
              setExpanded((v) => !v);
            }}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <SoundWave active={isPlaying} />
            <span className="shrink-0 rounded-full bg-[#D6000D]/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
              Juri
            </span>
            <span className="truncate text-xs font-semibold text-white">
              {shortTitle}
            </span>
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
              aria-label={isPlaying ? "Jeda suara" : "Putar suara"}
              className={cn(
                "flex size-7 items-center justify-center rounded-full transition-colors",
                isPlaying
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              )}
            >
              {isPlaying ? (
                <Pause className="size-3.5" />
              ) : (
                <Play className="size-3.5" />
              )}
            </button>

            <a
              href="/demo/demolive"
              aria-label="Kembali ke Dashboard Demo"
              className="flex size-7 items-center justify-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
              title="Kembali ke Dashboard Demo"
            >
              <ArrowLeft className="size-3.5" />
            </a>

            <a
              href="/demo/exit?to=/register"
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[#2B468B] px-2.5 text-[11px] font-semibold text-white hover:bg-[#3A5BB0]"
            >
              Daftar
              <ArrowRight className="size-3" />
            </a>

            <button
              type="button"
              onClick={() => setClosed(true)}
              aria-label="Tutup panduan"
              className="flex size-7 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Smooth auto-expand panel when narration ends */}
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
                <h3 className="text-sm font-bold text-white">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {description}
                </p>
              </div>
              <p className="rounded-xl bg-white/5 px-3 py-2 text-[11px] text-amber-200 ring-1 ring-white/10">
                💡 {tip}
              </p>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setAutoAudio((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium",
                    autoAudio
                      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                      : "bg-white/5 text-slate-400"
                  )}
                >
                  {autoAudio ? (
                    <Volume2 className="size-3.5" />
                  ) : (
                    <VolumeX className="size-3.5" />
                  )}
                  Auto-Suara: {autoAudio ? "ON" : "OFF"}
                </button>
                <a
                  href="/demo/exit?to=/register"
                  className="inline-flex items-center gap-1 rounded-full bg-[#D6000D] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#B5000B]"
                >
                  Buat Event Asli
                  <ArrowRight className="size-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {showHints && !expanded ? (
        <div className="no-print pointer-events-none fixed top-[3.6rem] left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900/90 px-3 py-1 text-[10px] font-medium text-slate-200 shadow-lg ring-1 ring-white/10 backdrop-blur-sm sm:gap-2">
          <span>↑ Ketuk judul untuk detail</span>
          <span className="hidden text-white/30 sm:inline">·</span>
          <span className="hidden sm:inline">Putar/jeda suara</span>
          <span className="text-white/30">·</span>
          <span className="font-semibold text-sky-300">
            <span className="sm:hidden">← Daftar</span>
            <span className="hidden sm:inline">
              ← Kembali ke Dashboard / Daftar
            </span>
          </span>
        </div>
      ) : null}
    </>
  );
}
