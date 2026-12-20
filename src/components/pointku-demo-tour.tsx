"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  GitFork,
  Layers,
  Link2,
  Minus,
  MinusCircle,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  SkipForward,
  Timer,
  Trophy,
  Tv,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRupiah } from "@/core/cart";
import { cn } from "@/lib/utils";
import { formatSecondsMMSS } from "@/modules/rubric/timer";

interface DemoStepMeta {
  id: string;
  shortTitle: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEMO_STEPS: DemoStepMeta[] = [
  {
    id: "modules",
    shortTitle: "1. Pilih Modul",
    title: "Pilih Modul Sesuai Kebutuhan & Buat Event",
    subtitle:
      "Cukup bayar modul yang benar-benar dipakai di satu event. Atur masa simpan data otomatis 2–5 bulan.",
    icon: Layers,
  },
  {
    id: "setup",
    shortTitle: "2. Peserta & Juri",
    title: "Jenjang, Nomor Urut & Master Juri",
    subtitle:
      "Pisahkan SD/SMP/SMA/Umum, urutkan peserta berdasarkan No. Urut, dan tugaskan juri spesifik per kriteria.",
    icon: Users,
  },
  {
    id: "rubric",
    shortTitle: "3. Rubrik & SUM/AVG",
    title: "Rubrik Bertingkat, Auto-Save & SUM/AVG",
    subtitle:
      "Pilih mode Pengali atau Persen, atur Jumlah (SUM) / Rata-rata (AVG) tiap kriteria, dan duplikasi 1 klik ke jenjang lain.",
    icon: ClipboardCheck,
  },
  {
    id: "juri",
    shortTitle: "4. Portal Juri",
    title: "Penilaian HP (Blind No. Urut + Penalti Inline)",
    subtitle:
      "Nama sekolah disembunyikan. Juri cukup tap tombol predikat, draf otomatis tersimpan di HP, dan penalti bisa dicatat di halaman yang sama.",
    icon: ShieldCheck,
  },
  {
    id: "timer",
    shortTitle: "5. Timer Lapangan",
    title: "Stopwatch Segmen, Carry-Over & Denda Otomatis",
    subtitle:
      "Uji langsung chronograph gelap ala broadcast! Pause saat transisi PBB → Variasi Formasi dan lihat sisa waktu carry-over.",
    icon: Timer,
  },
  {
    id: "bracket",
    shortTitle: "6. Bracket Gugur",
    title: "Bagan & Bracket Turnamen (Drag & Drop)",
    subtitle:
      "Atur urutan bagan manual atau acak, otomatis tangani BYE, dan pemenang langsung naik ke ronde berikutnya.",
    icon: GitFork,
  },
  {
    id: "live",
    shortTitle: "7. Monitor & Proyektor",
    title: "Monitor Nilai Live & Mode Proyektor 16:9",
    subtitle:
      "Panitia memantau sum per kriteria & prediksi juara real-time, sementara penonton melihat layar proyektor kontras tinggi.",
    icon: Activity,
  },
  {
    id: "output",
    shortTitle: "8. Sertifikat & Rekap",
    title: "E-Sertifikat, Berita Acara A4 & Link Rekap Privat",
    subtitle:
      "Tarik otomatis data juara ke template sertifikat ber-QR, cetak Berita Acara A4, dan bagikan link rekap privat tanpa kolom kosong.",
    icon: Award,
  },
];

const DEMO_MODULES = [
  {
    id: "rubric",
    name: "Modul Inti Penjurian",
    desc: "Rubrik, Timer Segmen, Penalti, Juara Kustom, Monitor Live, Berita Acara A4 & Link Rekap Privat.",
    price: 35000,
    required: true,
    color: "#2B468B",
  },
  {
    id: "leaderboard",
    name: "Live Leaderboard",
    desc: "Klasemen publik real-time, jadwal buka otomatis & Mode Proyektor 16:9.",
    price: 5000,
    required: false,
    color: "#D6000D",
  },
  {
    id: "bracket",
    name: "Bagan & Bracket Turnamen",
    desc: "Sistem gugur drag & drop, auto-BYE, dan input skor wasit dari HP.",
    price: 10000,
    required: false,
    color: "#0F766E",
  },
  {
    id: "certificate",
    name: "E-Sertifikat Otomatis",
    desc: "Editor drag & drop, QR verifikasi keaslian, dan unduh massal .ZIP.",
    price: 25000,
    required: false,
    color: "#2563EB",
  },
];

export function PointkuDemoTour() {
  const [stepIdx, setStepIdx] = useState(0);

  // Step 1: Interactive Module Selector
  const [selectedMods, setSelectedMods] = useState<string[]>([
    "rubric",
    "leaderboard",
  ]);
  const [retention, setRetention] = useState(3);

  // Auto-play guided tour
  const [autoPlay, setAutoPlay] = useState(false);

  // Step 3: Rubric SUM/AVG Demo (connected live to Step 7 & 8!)
  const [aggMode, setAggMode] = useState<"SUM" | "AVG">("SUM");

  // Step 4: Interactive Judge Mobile Simulator (connected live to Step 7 & 8!)
  const [judgeScores, setJudgeScores] = useState<Record<string, number>>({
    sikap: 8,
    baris: 7,
    kompak: 6,
  });
  const [demoPenaltyQty, setDemoPenaltyQty] = useState(1);

  // Step 5: Live Working Timer Demo
  const [timerSegIdx, setTimerSegIdx] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [segElapsed, setSegElapsed] = useState<[number, number]>([0, 0]);
  const timerLimits: [number, number] = [180, 120]; // 03:00 PBB, 02:00 Vafor
  const timerNames: [string, string] = ["PBB", "Variasi Formasi"];

  // Step 6: Interactive Bracket Final scores
  const [finalScoreA, setFinalScoreA] = useState(2);
  const [finalScoreB, setFinalScoreB] = useState(1);

  // Step 7: Live vs Projector toggle
  const [liveView, setLiveView] = useState<"panitia" | "projector">("panitia");

  // Step 8: Output preview tab
  const [outputTab, setOutputTab] = useState<"cert" | "ba" | "rekap">("cert");

  // Auto-play tour interval (pauses when user interacts manually)
  useEffect(() => {
    if (!autoPlay) return;
    const id = window.setInterval(() => {
      setStepIdx((cur) => (cur + 1) % DEMO_STEPS.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  // Keyboard arrow navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        setAutoPlay(false);
        setStepIdx((i) => Math.min(DEMO_STEPS.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setAutoPlay(false);
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSegElapsed((prev) => {
        const next: [number, number] = [...prev];
        next[timerSegIdx] += 1;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSegIdx]);

  const activeStep = DEMO_STEPS[stepIdx];
  const totalDemoPrice = DEMO_MODULES.filter((m) =>
    selectedMods.includes(m.id)
  ).reduce((sum, m) => sum + m.price, 0);

  function toggleDemoMod(id: string) {
    if (id === "rubric") return;
    setSelectedMods((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  // Judge Demo totals
  const demoRawTotal =
    (judgeScores.sikap ?? 0) * 2 +
    (judgeScores.baris ?? 0) * 1 +
    (judgeScores.kompak ?? 0) * 3;
  const demoPenaltyPts = demoPenaltyQty * 5;
  const demoFinalTotal = Math.max(0, demoRawTotal - demoPenaltyPts);

  // Timer Demo carry-over calculation
  const carryOver = timerSegIdx === 1 ? timerLimits[0] - segElapsed[0] : 0;
  const curLimit = Math.max(10, timerLimits[timerSegIdx] + carryOver);
  const curUsed = segElapsed[timerSegIdx];
  const curRemaining = curLimit - curUsed;
  const curOvertime = curRemaining < 0;
  const totalTimerUsed = segElapsed[0] + segElapsed[1];
  const totalTimerLimit = timerLimits[0] + timerLimits[1];
  const timerOvertimePenalty =
    totalTimerUsed > totalTimerLimit
      ? Math.ceil((totalTimerUsed - totalTimerLimit) / 60) * 5
      : 0;

  // Live connected standings for Step 7 & Step 8!
  const vaforNo3 = aggMode === "SUM" ? 12 : 6;
  const vaforNo2 = aggMode === "SUM" ? 14 : 7;
  const no3Penalty = demoPenaltyPts + timerOvertimePenalty;
  const no3Final = Math.max(0, demoRawTotal + vaforNo3 - no3Penalty);
  const liveStandings = [
    {
      code: "03",
      name: "SDI Al-Azhar (Demo Anda)",
      pbb: demoRawTotal,
      vafor: vaforNo3,
      penalty: no3Penalty,
      final: no3Final,
      isYou: true,
    },
    {
      code: "01",
      name: "SDN 1 Nusantara",
      pbb: 42,
      vafor: vaforNo2,
      penalty: 5,
      final: 42 + vaforNo2 - 5,
      isYou: false,
    },
    {
      code: "02",
      name: "SDN 2 Merdeka",
      pbb: 38,
      vafor: aggMode === "SUM" ? 10 : 5,
      penalty: 0,
      final: 38 + (aggMode === "SUM" ? 10 : 5),
      isYou: false,
    },
  ].sort((a, b) => b.final - a.final);

  const liveChampion = liveStandings[0];
  const bracketChampion =
    finalScoreA >= finalScoreB ? "SMAN 1 Garuda" : "MAN 1 Juara";
  const progressPercent = Math.round(((stepIdx + 1) / DEMO_STEPS.length) * 100);

  return (
    <div className="space-y-5">
      {/* Progress bar & Auto-play control */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-2.5 shadow-xs">
        <div className="flex flex-1 items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2B468B] to-[#D6000D] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[#2B468B]">
            {stepIdx + 1}/{DEMO_STEPS.length}
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          variant={autoPlay ? "default" : "outline"}
          className={
            autoPlay
              ? "h-8 gap-1.5 bg-[#D6000D] text-white hover:bg-[#B5000B]"
              : "h-8 gap-1.5 bg-white"
          }
          onClick={() => setAutoPlay((v) => !v)}
        >
          {autoPlay ? (
            <>
              <Pause className="size-3.5" />
              Hentikan Auto-Tur
            </>
          ) : (
            <>
              <Play className="size-3.5" />
              Putar Otomatis
            </>
          )}
        </Button>
      </div>

      {/* Step Navigation Pills */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {DEMO_STEPS.map((s, idx) => {
          const Icon = s.icon;
          const active = idx === stepIdx;
          const done = idx < stepIdx;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setStepIdx(idx);
              }}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all",
                active
                  ? "border-[#2B468B] bg-[#2B468B] text-white shadow-sm"
                  : done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-border bg-white text-muted-foreground hover:border-[#2B468B]/40 hover:text-[#2B2F36]"
              )}
            >
              {done ? (
                <CheckCircle2 className="size-3.5 text-emerald-600" />
              ) : (
                <Icon className="size-3.5" />
              )}
              {s.shortTitle}
            </button>
          );
        })}
      </div>

      {/* Main Interactive Frame */}
      <Card className="overflow-hidden border-border/80 bg-white shadow-sm">
        {/* Browser Mockup Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b bg-[#F8FAFC] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-400" />
            <span className="size-2.5 rounded-full bg-amber-400" />
            <span className="size-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="hidden rounded-md border bg-white px-3 py-0.5 font-mono text-[11px] text-muted-foreground sm:block">
            pointku.my.id/
            {activeStep.id === "juri"
              ? "juri/nilai/p-003"
              : activeStep.id === "modules"
                ? "register"
                : activeStep.id === "output"
                  ? "rekap/xK9mP2vQ..."
                  : `events/demo/${activeStep.id}`}
          </div>
          <Badge variant="outline" className="text-[10px]">
            Mode Demo Interaktif
          </Badge>
        </div>

        {/* Step Heading */}
        <div className="border-b px-5 py-4 sm:px-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2B468B]">
            Langkah {stepIdx + 1} dari {DEMO_STEPS.length}
          </p>
          <h2 className="mt-1 text-xl font-bold text-[#2B2F36] sm:text-2xl">
            {activeStep.title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeStep.subtitle}
          </p>
        </div>

        {/* Interactive Mockup Canvas */}
        <CardContent className="bg-[#F8FAFC] p-4 sm:p-7">
          {/* STEP 1: MODULES */}
          {activeStep.id === "modules" ? (
            <div className="space-y-5">
              <div className="grid gap-3.5 sm:grid-cols-2">
                {DEMO_MODULES.map((m) => {
                  const selected = selectedMods.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleDemoMod(m.id)}
                      className={cn(
                        "flex flex-col justify-between rounded-2xl border bg-white p-4 text-left transition-all",
                        selected
                          ? "border-[#2B468B] ring-2 ring-[#2B468B]/15"
                          : "hover:border-[#2B468B]/40"
                      )}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className="flex size-10 items-center justify-center rounded-xl text-xs font-bold text-white"
                            style={{ backgroundColor: m.color }}
                          >
                            {m.name.slice(0, 2).toUpperCase()}
                          </div>
                          {m.required ? (
                            <Badge className="bg-[#2B468B] text-[10px] text-white">
                              Wajib
                            </Badge>
                          ) : (
                            <div
                              className={cn(
                                "flex size-5 items-center justify-center rounded-full border",
                                selected
                                  ? "border-[#2B468B] bg-[#2B468B] text-white"
                                  : "border-input bg-white text-transparent"
                              )}
                            >
                              <Check className="size-3 stroke-[3]" />
                            </div>
                          )}
                        </div>
                        <p className="mt-3 text-sm font-bold text-[#2B2F36]">
                          {m.name}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {m.desc}
                        </p>
                      </div>
                      <p className="mt-3 border-t pt-2.5 text-sm font-bold tabular-nums text-[#2B2F36]">
                        {formatRupiah(m.price)}
                        <span className="text-xs font-normal text-muted-foreground">
                          /event
                        </span>
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-semibold text-[#2B2F36]">
                    Masa Simpan Otomatis:
                  </span>
                  {[2, 3, 4, 5].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRetention(m)}
                      className={cn(
                        "rounded-md border px-2.5 py-1 font-medium transition-colors",
                        retention === m
                          ? "border-[#2B468B] bg-[#2B468B] text-white"
                          : "bg-[#F8FAFC] text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {m} bln
                    </button>
                  ))}
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-muted-foreground">
                    Estimasi Total / Event
                  </p>
                  <p className="text-xl font-extrabold tabular-nums text-[#2B468B]">
                    {formatRupiah(totalDemoPrice)}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 2: SETUP */}
          {activeStep.id === "setup" ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#2B2F36]">
                    Peserta (Mode No. Urut)
                  </p>
                  <Badge variant="outline" className="text-[10px]">
                    SD · Rubrikasi
                  </Badge>
                </div>
                <div className="divide-y rounded-lg border text-xs">
                  {[
                    { code: "01", name: "SDN 1 Nusantara", cat: "SD" },
                    { code: "02", name: "SDN 2 Merdeka", cat: "SD" },
                    { code: "03", name: "SDI Al-Azhar", cat: "SD" },
                  ].map((p) => (
                    <div
                      key={p.code}
                      className="flex items-center justify-between px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <Badge className="bg-[#EEF2FA] font-mono text-[11px] text-[#2B468B]">
                          {p.code}
                        </Badge>
                        <span className="font-semibold text-[#2B2F36]">
                          {p.name}
                        </span>
                      </div>
                      <span className="text-muted-foreground">{p.cat}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Di portal juri, hanya <strong>No. Urut 01, 02, 03</strong>{" "}
                  yang tampil agar penilaian objektif.
                </p>
              </div>

              <div className="space-y-3 rounded-xl border bg-white p-4">
                <p className="text-sm font-bold text-[#2B2F36]">
                  Master Juri &amp; Penugasan Spesifik
                </p>
                <div className="space-y-2.5 text-xs">
                  {[
                    {
                      name: "Kapten Budi Santoso",
                      badges: [
                        { label: "SD: PBB", cls: "border-[#2B468B]/30 bg-[#EEF2FA] text-[#2B468B]" },
                        { label: "Pengawas Penalti", cls: "border-red-300 bg-red-50 text-[#D6000D]" },
                      ],
                    },
                    {
                      name: "Adli Pratama",
                      badges: [
                        { label: "SD: Variasi Formasi", cls: "border-[#2B468B]/30 bg-[#EEF2FA] text-[#2B468B]" },
                      ],
                    },
                    {
                      name: "Rina Wulandari",
                      badges: [
                        { label: "Timekeeper", cls: "border-emerald-300 bg-emerald-50 text-emerald-700" },
                        { label: "Wasit Bracket", cls: "border-[#2B468B]/30 bg-[#EEF2FA] text-[#2B468B]" },
                      ],
                    },
                  ].map((j) => (
                    <div
                      key={j.name}
                      className="rounded-lg border bg-[#F8FAFC] p-3"
                    >
                      <p className="font-semibold text-[#2B2F36]">{j.name}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {j.badges.map((b) => (
                          <Badge
                            key={b.label}
                            variant="outline"
                            className={cn("text-[10px]", b.cls)}
                          >
                            {b.label}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 3: RUBRIC */}
          {activeStep.id === "rubric" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-4">
                <div>
                  <p className="text-sm font-bold text-[#2B2F36]">
                    Kriteria Utama: Variasi &amp; Formasi
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Perubahan tersimpan otomatis (auto-save) · Bisa diduplikasi
                    ke SMP/SMA/Umum 1 klik.
                  </p>
                </div>
                <Badge className="bg-emerald-600 text-[10px] text-white">
                  Auto-Save Aktif
                </Badge>
              </div>

              <div className="rounded-xl border bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Perhitungan Multi-Juri:
                    </span>
                    <div className="inline-flex rounded-md border bg-[#F8FAFC] p-0.5">
                      <button
                        type="button"
                        onClick={() => setAggMode("SUM")}
                        className={cn(
                          "rounded px-2.5 py-1 text-xs font-semibold",
                          aggMode === "SUM"
                            ? "bg-[#2B468B] text-white"
                            : "text-muted-foreground"
                        )}
                      >
                        Jumlah (SUM)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAggMode("AVG")}
                        className={cn(
                          "rounded px-2.5 py-1 text-xs font-semibold",
                          aggMode === "AVG"
                            ? "bg-[#2B468B] text-white"
                            : "text-muted-foreground"
                        )}
                      >
                        Rata-rata (AVG)
                      </button>
                    </div>
                  </div>
                  <Badge variant="outline" className="font-mono text-xs">
                    Contoh 2 juri (6 &amp; 6) →{" "}
                    <strong className="ml-1 text-[#2B468B]">
                      {aggMode === "SUM" ? "12.00" : "6.00"}
                    </strong>
                  </Badge>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    { label: "CUKUP", vals: [1, 2, 3] },
                    { label: "BAIK", vals: [4, 5, 6] },
                    { label: "SANGAT BAIK", vals: [7, 8, 9] },
                  ].map((tier) => (
                    <div
                      key={tier.label}
                      className="rounded-lg bg-[#F8FAFC] p-3 text-center"
                    >
                      <p className="text-[11px] font-bold tracking-wider text-muted-foreground">
                        {tier.label}
                      </p>
                      <div className="mt-2 flex justify-center gap-1.5">
                        {tier.vals.map((v) => (
                          <span
                            key={v}
                            className="flex size-9 items-center justify-center rounded-lg border bg-white font-mono text-sm font-semibold"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 4: JUDGE PORTAL */}
          {activeStep.id === "juri" ? (
            <div className="mx-auto max-w-md overflow-hidden rounded-[2rem] border-8 border-[#2B2F36] bg-[#F8FAFC] shadow-xl">
              <div className="flex items-center justify-between bg-[#2B468B] px-4 py-3 text-white">
                <div>
                  <p className="text-[10px] text-white/75">Portal Dewan Juri</p>
                  <p className="font-mono text-lg font-extrabold">
                    No. Urut 03
                  </p>
                </div>
                <div className="rounded-lg bg-white/15 px-3 py-1 text-right">
                  <p className="text-[10px] text-white/80">Skor Akhir</p>
                  <p className="font-mono text-xl font-black tabular-nums">
                    {demoFinalTotal.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-4">
                {[
                  { id: "sikap", label: "Sikap Sempurna", w: 2 },
                  { id: "baris", label: "Kerapihan Barisan", w: 1 },
                  { id: "kompak", label: "Kekompakan Gerak", w: 3 },
                ].map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2 rounded-xl border bg-white p-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#2B2F36]">
                        {item.label}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        ×{item.w}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {[4, 5, 6, 7, 8, 9].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            setJudgeScores((prev) => ({
                              ...prev,
                              [item.id]: v,
                            }))
                          }
                          className={cn(
                            "h-9 flex-1 rounded-lg border font-mono text-sm font-bold transition-colors",
                            judgeScores[item.id] === v
                              ? "border-[#2B468B] bg-[#2B468B] text-white"
                              : "bg-[#F8FAFC] hover:border-[#2B468B]/40"
                          )}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Inline Penalty Card */}
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/70 p-3">
                  <div>
                    <p className="flex items-center gap-1 text-xs font-bold text-[#D6000D]">
                      <MinusCircle className="size-3.5" />
                      Penalti Inline (−5 / kejadian)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Total potongan: −{demoPenaltyPts}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDemoPenaltyQty((q) => Math.max(0, q - 1))
                      }
                      className="flex size-7 items-center justify-center rounded hover:bg-muted"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-5 text-center font-mono text-xs font-bold">
                      {demoPenaltyQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDemoPenaltyQty((q) => q + 1)}
                      className="flex size-7 items-center justify-center rounded hover:bg-muted"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-center text-[10px] text-emerald-700">
                  ✓ Draf tersimpan otomatis di perangkat (anti-refresh)
                </p>
              </div>
            </div>
          ) : null}

          {/* STEP 5: LIVE TIMER */}
          {activeStep.id === "timer" ? (
            <div className="mx-auto max-w-xl space-y-4">
              <div className="flex flex-wrap gap-2">
                {timerNames.map((n, i) => (
                  <Badge
                    key={n}
                    variant={i === timerSegIdx ? "default" : "outline"}
                    className={
                      i === timerSegIdx
                        ? "bg-[#2B468B] text-white"
                        : "bg-white text-muted-foreground"
                    }
                  >
                    {i + 1}. {n}: {formatSecondsMMSS(segElapsed[i])} /{" "}
                    {formatSecondsMMSS(timerLimits[i])}
                  </Badge>
                ))}
              </div>

              <div
                className={cn(
                  "rounded-2xl border p-8 text-center text-white shadow-xl",
                  curOvertime
                    ? "border-[#D6000D] bg-gradient-to-br from-[#2B0A0D] via-slate-950 to-slate-950"
                    : "border-slate-800 bg-gradient-to-br from-[#0F1E42] via-slate-950 to-slate-950"
                )}
              >
                <div className="mb-3 flex flex-wrap justify-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200">
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        timerRunning
                          ? "animate-pulse bg-emerald-400"
                          : "bg-slate-400"
                      )}
                    />
                    {timerNames[timerSegIdx]}
                  </span>
                  {carryOver !== 0 ? (
                    <span className="rounded-full bg-sky-500/20 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-200">
                      Carry-over +{formatSecondsMMSS(Math.abs(carryOver))} →{" "}
                      {formatSecondsMMSS(curLimit)}
                    </span>
                  ) : null}
                </div>
                <p
                  className={cn(
                    "font-mono text-7xl font-black tracking-tight tabular-nums",
                    curOvertime ? "text-red-400" : "text-white"
                  )}
                >
                  {formatSecondsMMSS(curUsed)}
                </p>
                <p className="mt-3 font-mono text-xs text-slate-300">
                  Sisa segmen: {formatSecondsMMSS(Math.max(0, curRemaining))} |
                  Total aktif: {formatSecondsMMSS(totalTimerUsed)}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {!timerRunning ? (
                  <Button
                    type="button"
                    className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() => setTimerRunning(true)}
                  >
                    <Play className="size-4" />
                    Mulai
                  </Button>
                ) : (
                  <Button
                    type="button"
                    className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
                    onClick={() => setTimerRunning(false)}
                  >
                    <Pause className="size-4" />
                    Pause / Jeda
                  </Button>
                )}
                {timerSegIdx === 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-1.5 bg-white"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSegIdx(1);
                    }}
                  >
                    <SkipForward className="size-4" />
                    Lanjut Variasi Formasi
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  className="gap-1.5 text-destructive"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSegIdx(0);
                    setSegElapsed([0, 0]);
                  }}
                >
                  <RotateCcw className="size-4" />
                  Reset
                </Button>
              </div>
            </div>
          ) : null}

          {/* STEP 6: BRACKET */}
          {activeStep.id === "bracket" ? (
            <div className="overflow-x-auto pb-2">
              <div className="grid min-w-[600px] grid-cols-3 items-center gap-6">
                <div className="space-y-4">
                  <p className="text-center text-xs font-bold uppercase tracking-wider text-[#2B468B]">
                    Semifinal
                  </p>
                  {[
                    { a: "SMAN 1 Garuda", sa: 3, b: "SMAN 4 Elang", sb: 1, win: "a" },
                    { a: "SMK 2 Harapan", sa: 2, b: "MAN 1 Juara", sb: 4, win: "b" },
                  ].map((m, i) => (
                    <div key={i} className="overflow-hidden rounded-xl border bg-white shadow-xs">
                      <div className={cn("flex justify-between px-3 py-2 text-xs", m.win === "a" ? "font-bold text-[#2B468B]" : "opacity-50")}>
                        <span>{m.a}</span>
                        <span className="font-mono">{m.sa}</span>
                      </div>
                      <div className={cn("flex justify-between border-t px-3 py-2 text-xs", m.win === "b" ? "font-bold text-[#2B468B]" : "opacity-50")}>
                        <span>{m.b}</span>
                        <span className="font-mono">{m.sb}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <p className="text-center text-xs font-bold uppercase tracking-wider text-[#D6000D]">
                    Final (Klik +/− untuk ubah skor!)
                  </p>
                  <div className="overflow-hidden rounded-xl border-2 border-[#2B468B] bg-white shadow-md">
                    <div
                      className={cn(
                        "flex items-center justify-between gap-2 px-3 py-2.5 text-xs",
                        finalScoreA >= finalScoreB
                          ? "bg-[#EEF2FA]/70 font-bold text-[#2B468B]"
                          : "text-muted-foreground"
                      )}
                    >
                      <span>SMAN 1 Garuda</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFinalScoreA((v) => Math.max(0, v - 1))}
                          className="flex size-6 items-center justify-center rounded border bg-white hover:bg-muted"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-sm font-bold">
                          {finalScoreA}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFinalScoreA((v) => v + 1)}
                          className="flex size-6 items-center justify-center rounded border bg-white hover:bg-muted"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                    </div>
                    <div
                      className={cn(
                        "flex items-center justify-between gap-2 border-t px-3 py-2.5 text-xs",
                        finalScoreB > finalScoreA
                          ? "bg-[#EEF2FA]/70 font-bold text-[#2B468B]"
                          : "text-muted-foreground"
                      )}
                    >
                      <span>MAN 1 Juara</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFinalScoreB((v) => Math.max(0, v - 1))}
                          className="flex size-6 items-center justify-center rounded border bg-white hover:bg-muted"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-sm font-bold">
                          {finalScoreB}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFinalScoreB((v) => v + 1)}
                          className="flex size-6 items-center justify-center rounded border bg-white hover:bg-muted"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center transition-all">
                  <Trophy className="mx-auto size-8 text-amber-500" />
                  <p className="mt-2 text-xs font-semibold text-amber-800">
                    Juara 1 (Live)
                  </p>
                  <p className="mt-0.5 text-base font-extrabold text-[#2B2F36]">
                    {bracketChampion}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* STEP 7: LIVE MONITOR & PROJECTOR */}
          {activeStep.id === "live" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={liveView === "panitia" ? "default" : "outline"}
                  className={liveView === "panitia" ? "bg-[#2B468B] text-white" : "bg-white"}
                  onClick={() => setLiveView("panitia")}
                >
                  <Activity className="mr-1.5 size-3.5" />
                  Monitor Panitia
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={liveView === "projector" ? "default" : "outline"}
                  className={liveView === "projector" ? "bg-slate-900 text-white" : "bg-white"}
                  onClick={() => setLiveView("projector")}
                >
                  <Tv className="mr-1.5 size-3.5" />
                  Mode Proyektor 16:9
                </Button>
              </div>

              {liveView === "panitia" ? (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Skor <strong>SDI Al-Azhar (No. Urut 03)</strong> terhubung
                    langsung dari input Anda di <strong>Langkah 3 (SUM/AVG)</strong>,{" "}
                    <strong>Langkah 4 (Portal Juri)</strong>, dan{" "}
                    <strong>Langkah 5 (Timer)</strong>!
                  </p>
                  <div className="overflow-x-auto rounded-xl border bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b bg-[#F8FAFC] text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2.5">Rank</th>
                          <th className="px-3 py-2.5">No. Urut &amp; Sekolah</th>
                          <th className="px-3 py-2.5 text-right">PBB</th>
                          <th className="px-3 py-2.5 text-right">
                            Vafor ({aggMode})
                          </th>
                          <th className="px-3 py-2.5 text-right text-[#D6000D]">
                            Penalti
                          </th>
                          <th className="px-3 py-2.5 text-right text-[#2B468B]">
                            Akhir
                          </th>
                          <th className="px-3 py-2.5">Prediksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {liveStandings.map((row, idx) => (
                          <tr
                            key={row.code}
                            className={row.isYou ? "bg-[#EEF2FA]/50" : undefined}
                          >
                            <td className="px-3 py-2.5 font-mono font-bold">
                              #{idx + 1}
                            </td>
                            <td className="px-3 py-2.5 font-semibold">
                              <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">
                                {row.code}
                              </span>
                              {row.name}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {row.pbb.toFixed(2)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {row.vafor.toFixed(2)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[#D6000D]">
                              {row.penalty > 0 ? `−${row.penalty}` : "0"}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-extrabold text-[#2B468B]">
                              {row.final.toFixed(2)}
                            </td>
                            <td className="px-3 py-2.5">
                              <Badge
                                className={
                                  idx === 0
                                    ? "bg-amber-500 text-[10px] text-white"
                                    : "bg-slate-100 text-[10px] text-slate-700"
                                }
                              >
                                {idx === 0
                                  ? "Juara Umum"
                                  : `Juara Utama ${idx + 1}`}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                    <div>
                      <p className="text-sm font-bold">LKBB Nusantara 2026</p>
                      <p className="text-[11px] text-slate-400">
                        Jenjang SD · Sinkron Live dengan Demo Anda
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-2.5 py-0.5 text-[10px] font-bold text-red-400">
                      <span className="size-1.5 animate-pulse rounded-full bg-red-400" />
                      LIVE
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {liveStandings.map((row, idx) => (
                      <div
                        key={row.code}
                        className={cn(
                          "flex items-center justify-between rounded-xl border px-4 py-3 transition-all",
                          row.isYou
                            ? "border-sky-500/60 bg-slate-900 ring-1 ring-sky-500/30"
                            : "border-slate-800 bg-slate-900"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-lg font-black text-amber-400">
                            #{idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-bold">{row.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {idx === 0
                                ? "Juara Umum"
                                : `Juara Utama ${idx + 1}`}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xl font-black text-sky-400">
                          {row.final.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* STEP 8: OUTPUT */}
          {activeStep.id === "output" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={outputTab === "cert" ? "default" : "outline"}
                  className={outputTab === "cert" ? "bg-[#2563EB] text-white" : "bg-white"}
                  onClick={() => setOutputTab("cert")}
                >
                  <ScrollText className="mr-1.5 size-3.5" />
                  E-Sertifikat Live
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={outputTab === "ba" ? "default" : "outline"}
                  className={outputTab === "ba" ? "bg-[#2B468B] text-white" : "bg-white"}
                  onClick={() => setOutputTab("ba")}
                >
                  <FileText className="mr-1.5 size-3.5" />
                  Berita Acara A4
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={outputTab === "rekap" ? "default" : "outline"}
                  className={outputTab === "rekap" ? "bg-emerald-700 text-white" : "bg-white"}
                  onClick={() => setOutputTab("rekap")}
                >
                  <Link2 className="mr-1.5 size-3.5" />
                  Link Rekap Privat
                </Button>
              </div>

              {outputTab === "cert" ? (
                <div className="mx-auto max-w-lg rounded-2xl border-4 border-[#2B468B] bg-gradient-to-br from-white via-[#F8FAFC] to-[#EEF2FA] p-8 text-center shadow-lg">
                  <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#2B468B]">
                    Sertifikat Penghargaan
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Diberikan kepada Juara Umum (Live dari Simulasi Anda):
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-[#2B2F36]">
                    {liveChampion.name}
                  </p>
                  <Badge className="mt-2 bg-amber-500 text-xs text-white">
                    Juara Umum · Skor {liveChampion.final.toFixed(2)}
                  </Badge>
                  <div className="mt-5 flex items-center justify-center gap-3 border-t pt-4 text-[11px] text-muted-foreground">
                    <QrCode className="size-10 text-[#2B2F36]" />
                    <div className="text-left">
                      <p className="font-semibold text-[#2B2F36]">
                        Verifikasi QR Asli
                      </p>
                      <p className="font-mono text-[10px]">
                        pointku.my.id/verify/PK-2026-001
                      </p>
                    </div>
                  </div>
                </div>
              ) : outputTab === "ba" ? (
                <Card className="mx-auto max-w-lg bg-white font-serif shadow-sm">
                  <CardHeader className="border-b pb-3 text-center">
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-[#2B2F36]">
                      Berita Acara Penetapan Juara
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      LKBB Nusantara 2026 · Jenjang SD
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-4 font-sans text-xs">
                    {liveStandings.map((row, idx) => (
                      <div
                        key={row.code}
                        className="flex items-center justify-between border-b pb-2"
                      >
                        <span>
                          <strong>
                            {idx === 0 ? "Juara Umum" : `Juara Utama ${idx + 1}`}
                          </strong>{" "}
                          — {row.name}
                        </span>
                        <span className="font-mono font-bold text-[#2B468B]">
                          {row.final.toFixed(2)}
                        </span>
                      </div>
                    ))}
                    <p className="pt-2 text-center text-[11px] text-muted-foreground">
                      Tanda tangan otomatis menarik nama juri dari Master Juri ·
                      Siap cetak PDF A4 &amp; Excel (.xlsx).
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <Card className="mx-auto max-w-lg bg-white shadow-sm">
                  <CardHeader className="border-b pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm text-[#2B2F36]">
                        Rekap Privat — SDI Al-Azhar (No. Urut 03)
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className="border-emerald-300 bg-emerald-50 text-[10px] text-emerald-700"
                      >
                        noindex
                      </Badge>
                    </div>
                    <div className="mt-2 flex items-center justify-between rounded-md border bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[10px] text-muted-foreground">
                      <span>pointku.my.id/rekap/xK9mP2vQ...</span>
                      <Copy className="size-3" />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-4 text-xs">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border bg-[#F8FAFC] p-2">
                        <p className="text-[10px] text-muted-foreground">Mentah</p>
                        <p className="font-mono font-bold">
                          {(demoRawTotal + vaforNo3).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-red-200 bg-red-50 p-2">
                        <p className="text-[10px] text-[#D6000D]">Penalti</p>
                        <p className="font-mono font-bold text-[#D6000D]">
                          −{no3Penalty}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#2B468B]/30 bg-[#EEF2FA] p-2">
                        <p className="text-[10px] text-[#2B468B]">Akhir</p>
                        <p className="font-mono font-extrabold text-[#2B468B]">
                          {no3Final.toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Setiap kriteria dipisah per tabel dan hanya menampilkan
                      juri yang benar-benar menilai kriteria tersebut (bebas
                      kolom strip kosong).
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : null}
        </CardContent>

        {/* Bottom Prev/Next Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-white px-5 py-4 sm:px-7">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            <ArrowLeft className="size-4" />
            Sebelumnya
          </Button>

          {stepIdx < DEMO_STEPS.length - 1 ? (
            <Button
              type="button"
              size="sm"
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              onClick={() =>
                setStepIdx((i) => Math.min(DEMO_STEPS.length - 1, i + 1))
              }
            >
              Lanjut: {DEMO_STEPS[stepIdx + 1].shortTitle}
              <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button
              asChild
              size="sm"
              className="gap-1.5 bg-[#D6000D] text-white hover:bg-[#B5000B]"
            >
              <Link href="/register">
                Coba Buat Event Asli
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
