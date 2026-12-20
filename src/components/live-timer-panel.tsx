"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Save,
  SkipForward,
  Square,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  calculateTimerPenalty,
  formatSecondsMMSS,
  type TimerConfigDTO,
  type TimerSegmentUsage,
} from "@/modules/rubric/timer";

export interface LiveTimerParticipant {
  id: string;
  code: string;
  name?: string;
}

export interface LiveTimerLogSummary {
  id: string;
  participantCode: string;
  totalActiveSeconds: number;
  overtimeSeconds: number;
  calculatedPenalty: number;
  recordedBy: string;
}

interface PersistedTimerState {
  participantId: string;
  segmentIndex: number;
  segmentAccumulated: number[];
  isRunning: boolean;
  startedAtMs: number | null;
  isFinished: boolean;
  manualCorrectionDelta: number;
}

export function LiveTimerPanel({
  storageKeyPrefix,
  categoryName,
  config,
  participants,
  hideParticipantName = false,
  recentLogs = [],
  onSaveTimer,
}: {
  storageKeyPrefix: string;
  categoryName: string;
  config: TimerConfigDTO;
  participants: LiveTimerParticipant[];
  hideParticipantName?: boolean;
  recentLogs?: LiveTimerLogSummary[];
  onSaveTimer: (input: {
    categoryId: string;
    participantId: string;
    totalActiveSeconds: number;
    segmentDurations?: TimerSegmentUsage[];
  }) => Promise<
    | { ok: true; calculatedPenalty: number }
    | { ok: false; error: string }
  >;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const storageKey = `${storageKeyPrefix}:${config.categoryId}`;

  const activeSegments = useMemo(
    () =>
      config.mode === "SEGMENTED" && config.segments.length > 0
        ? config.segments
        : [
            {
              id: "global",
              name: "Durasi Tampil",
              durationSeconds: config.maxTotalSeconds,
            },
          ],
    [config]
  );

  const [selectedParticipantId, setSelectedParticipantId] = useState(
    participants[0]?.id ?? ""
  );
  const participantStorageKey = `${storageKeyPrefix}:${config.categoryId}:${selectedParticipantId || "none"}`;

  function loadPersistedForParticipant(pid: string): PersistedTimerState {
    const empty: PersistedTimerState = {
      participantId: pid,
      segmentIndex: 0,
      segmentAccumulated: activeSegments.map(() => 0),
      isRunning: false,
      startedAtMs: null,
      isFinished: false,
      manualCorrectionDelta: 0,
    };
    if (typeof window === "undefined" || !pid) return empty;
    try {
      const key = `${storageKeyPrefix}:${config.categoryId}:${pid}`;
      const raw = window.localStorage.getItem(key);
      if (!raw) return empty;
      const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
      const arr = activeSegments.map((_, i) =>
        Math.max(0, Number(parsed.segmentAccumulated?.[i] ?? 0))
      );
      return {
        participantId: pid,
        segmentIndex: Math.min(
          Math.max(0, Number(parsed.segmentIndex ?? 0)),
          activeSegments.length - 1
        ),
        segmentAccumulated: arr,
        isRunning: Boolean(parsed.isRunning && parsed.startedAtMs),
        startedAtMs:
          typeof parsed.startedAtMs === "number" ? parsed.startedAtMs : null,
        isFinished: Boolean(parsed.isFinished),
        manualCorrectionDelta: Number(parsed.manualCorrectionDelta ?? 0) || 0,
      };
    } catch {
      return empty;
    }
  }

  const [state, setState] = useState<PersistedTimerState>(() =>
    loadPersistedForParticipant(participants[0]?.id ?? "")
  );

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const hydratedRef = useRef(false);

  // Persist EACH participant's timer state independently so switching participants never wipes it
  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
    }
    if (!state.participantId) return;
    try {
      window.localStorage.setItem(participantStorageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [participantStorageKey, state]);

  function handleSelectParticipant(pid: string) {
    setMessage(null);
    setSelectedParticipantId(pid);
    setState(loadPersistedForParticipant(pid));
  }

  // Smooth tick while running
  useEffect(() => {
    if (!state.isRunning) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [state.isRunning]);

  const liveDeltaSeconds =
    state.isRunning && state.startedAtMs !== null
      ? Math.max(0, (nowMs - state.startedAtMs) / 1000)
      : 0;

  const segmentUsages: TimerSegmentUsage[] = activeSegments.map((seg, idx) => {
    const base = state.segmentAccumulated[idx] ?? 0;
    const used =
      idx === state.segmentIndex ? base + liveDeltaSeconds : base;
    return {
      id: seg.id,
      name: seg.name,
      limitSeconds: seg.durationSeconds,
      usedSeconds: Math.floor(used),
    };
  });

  const currentSeg = activeSegments[state.segmentIndex] ?? activeSegments[0];
  const currentSegUsed = Math.floor(
    (state.segmentAccumulated[state.segmentIndex] ?? 0) + liveDeltaSeconds
  );

  // Compute carry-over bonus from previous completed segments
  const carryOverBonus =
    config.mode === "SEGMENTED" && config.allowCarryOver
      ? activeSegments
          .slice(0, state.segmentIndex)
          .reduce(
            (bonus, seg, idx) =>
              bonus + (seg.durationSeconds - Math.floor(state.segmentAccumulated[idx] ?? 0)),
            0
          )
      : 0;

  const isPendingStorageUnused = storageKey;
  void isPendingStorageUnused;
  const effectiveCurrentLimit = Math.max(
    0,
    currentSeg.durationSeconds + carryOverBonus
  );
  const currentRemaining = effectiveCurrentLimit - currentSegUsed;
  const isOvertime = currentRemaining < 0;

  const rawTotalActiveSeconds = segmentUsages.reduce(
    (sum, s) => sum + s.usedSeconds,
    0
  );
  const adjustedTotalSeconds = Math.max(
    0,
    rawTotalActiveSeconds + state.manualCorrectionDelta
  );

  const calc = calculateTimerPenalty(
    config,
    adjustedTotalSeconds,
    segmentUsages
  );

  function handleStart() {
    setMessage(null);
    const now = Date.now();
    setNowMs(now);
    setState((prev) => ({
      ...prev,
      isRunning: true,
      isFinished: false,
      startedAtMs: now,
    }));
  }

  function handlePause() {
    const now = Date.now();
    setState((prev) => {
      if (!prev.isRunning || prev.startedAtMs === null) return prev;
      const elapsed = Math.max(0, (now - prev.startedAtMs) / 1000);
      const nextArr = [...prev.segmentAccumulated];
      nextArr[prev.segmentIndex] = (nextArr[prev.segmentIndex] ?? 0) + elapsed;
      return {
        ...prev,
        segmentAccumulated: nextArr,
        isRunning: false,
        startedAtMs: null,
      };
    });
  }

  function handleNextSegment() {
    const now = Date.now();
    setState((prev) => {
      const nextArr = [...prev.segmentAccumulated];
      if (prev.isRunning && prev.startedAtMs !== null) {
        nextArr[prev.segmentIndex] =
          (nextArr[prev.segmentIndex] ?? 0) +
          Math.max(0, (now - prev.startedAtMs) / 1000);
      }
      const nextIdx = Math.min(prev.segmentIndex + 1, activeSegments.length - 1);
      return {
        ...prev,
        segmentAccumulated: nextArr,
        segmentIndex: nextIdx,
        isRunning: false,
        startedAtMs: null,
      };
    });
  }

  function handleFinishTotal() {
    const now = Date.now();
    setState((prev) => {
      const nextArr = [...prev.segmentAccumulated];
      if (prev.isRunning && prev.startedAtMs !== null) {
        nextArr[prev.segmentIndex] =
          (nextArr[prev.segmentIndex] ?? 0) +
          Math.max(0, (now - prev.startedAtMs) / 1000);
      }
      return {
        ...prev,
        segmentAccumulated: nextArr,
        isRunning: false,
        startedAtMs: null,
        isFinished: true,
      };
    });
  }

  function performReset(newParticipantId?: string) {
    setMessage(null);
    setConfirmResetOpen(false);
    setState((prev) => ({
      participantId: newParticipantId ?? prev.participantId,
      segmentIndex: 0,
      segmentAccumulated: activeSegments.map(() => 0),
      isRunning: false,
      startedAtMs: null,
      isFinished: false,
      manualCorrectionDelta: 0,
    }));
  }

  function handleSave() {
    if (!state.participantId) {
      setMessage({ type: "error", text: "Pilih nomor urut peserta terlebih dahulu." });
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const res = await onSaveTimer({
        categoryId: config.categoryId,
        participantId: state.participantId,
        totalActiveSeconds: adjustedTotalSeconds,
        segmentDurations: segmentUsages,
      });

      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }

      const selected = participants.find((p) => p.id === state.participantId);
      setMessage({
        type: "success",
        text:
          res.calculatedPenalty > 0
            ? `Waktu No. Urut ${selected?.code ?? ""} tersimpan & penalti otomatis −${res.calculatedPenalty} dikirim ke PenaltyLog.`
            : `Waktu No. Urut ${selected?.code ?? ""} tersimpan (Tepat waktu / tanpa penalti).`,
      });
      performReset(state.participantId);
      router.refresh();
    });
  }

  const selectedParticipant = participants.find(
    (p) => p.id === state.participantId
  );

  return (
    <div className="space-y-5">
      <Card
        className={
          isOvertime
            ? "border-red-300 bg-red-50/40"
            : "bg-white"
        }
      >
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Timer className="size-5 text-[#2B468B]" />
                Live Timer Lapangan — {categoryName}
              </CardTitle>
              <CardDescription>
                Mode: <strong>{config.mode === "SEGMENTED" ? "Per Segmen" : "Global"}</strong>
                {config.mode === "SEGMENTED" && config.allowCarryOver
                  ? " (Carry-Over aktif)"
                  : ""}{" "}
                &middot; Batas total:{" "}
                <strong className="font-mono">
                  {formatSecondsMMSS(calc.totalLimitSeconds)}
                </strong>
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className={
                isOvertime
                  ? "border-red-400 bg-red-100 text-[#D6000D]"
                  : state.isRunning
                    ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                    : ""
              }
            >
              {isOvertime
                ? "OVERTIME"
                : state.isRunning
                  ? "Berjalan"
                  : state.isFinished
                    ? "Selesai"
                    : "Siap / Pause"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Participant Picker */}
          <div className="space-y-1.5">
            <Label htmlFor={`timer-participant-${config.categoryId}`}>
              Nomor Urut Peserta
            </Label>
            <select
              id={`timer-participant-${config.categoryId}`}
              value={selectedParticipantId}
              disabled={isPending}
              onChange={(e) => handleSelectParticipant(e.target.value)}
              className="flex h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-medium shadow-xs outline-none"
            >
              {participants.length === 0 ? (
                <option value="">Belum ada peserta di jenjang ini</option>
              ) : (
                participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {hideParticipantName || !p.name
                      ? `No. Urut ${p.code}`
                      : `${p.code} — ${p.name}`}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Segment Pills (Segmented mode) */}
          {config.mode === "SEGMENTED" ? (
            <div className="flex flex-wrap gap-2">
              {activeSegments.map((seg, idx) => {
                const isActive = idx === state.segmentIndex;
                const used = segmentUsages[idx]?.usedSeconds ?? 0;
                return (
                  <div
                    key={seg.id}
                    className={
                      isActive
                        ? "rounded-lg border-2 border-[#2B468B] bg-[#EEF2FA] px-3 py-1.5 text-xs font-bold text-[#2B468B]"
                        : "rounded-lg border bg-[#F8FAFC] px-3 py-1.5 text-xs text-muted-foreground"
                    }
                  >
                    {idx + 1}. {seg.name}:{" "}
                    <span className="font-mono">
                      {formatSecondsMMSS(used)} / {formatSecondsMMSS(seg.durationSeconds)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Broadcast Dark Digital Chronograph Display */}
          <div
            className={
              isOvertime
                ? "relative overflow-hidden rounded-2xl border-2 border-[#D6000D] bg-gradient-to-br from-[#2B0A0D] via-slate-950 to-slate-950 px-5 py-9 text-center text-white shadow-lg"
                : "relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0F1E42] via-slate-950 to-slate-950 px-5 py-9 text-center text-white shadow-lg"
            }
          >
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
              <span
                className={
                  isOvertime
                    ? "inline-flex items-center gap-1.5 rounded-full bg-[#D6000D]/25 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-red-300 ring-1 ring-red-500/40"
                    : state.isRunning
                      ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/40"
                      : "inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-300 ring-1 ring-white/15"
                }
              >
                <span
                  className={
                    isOvertime
                      ? "size-2 animate-ping rounded-full bg-red-400"
                      : state.isRunning
                        ? "size-2 animate-pulse rounded-full bg-emerald-400"
                        : "size-2 rounded-full bg-slate-400"
                  }
                />
                {currentSeg.name}
              </span>

              {carryOverBonus !== 0 ? (
                <span className="rounded-full bg-sky-500/20 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-200 ring-1 ring-sky-400/30">
                  Carry-over {carryOverBonus > 0 ? "+" : "−"}
                  {formatSecondsMMSS(Math.abs(carryOverBonus))} → Batas{" "}
                  {formatSecondsMMSS(effectiveCurrentLimit)}
                </span>
              ) : (
                <span className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                  Batas {formatSecondsMMSS(effectiveCurrentLimit)}
                </span>
              )}
            </div>

            <p
              className={
                isOvertime
                  ? "font-mono text-7xl font-black tracking-tight tabular-nums text-red-400 drop-shadow-[0_0_24px_rgba(239,68,68,0.45)] sm:text-8xl"
                  : "font-mono text-7xl font-black tracking-tight tabular-nums text-white drop-shadow-[0_0_20px_rgba(59,130,246,0.3)] sm:text-8xl"
              }
            >
              {formatSecondsMMSS(currentSegUsed)}
            </p>

            {/* Sleek progress bar */}
            <div className="mx-auto mt-5 h-2 max-w-md overflow-hidden rounded-full bg-white/10">
              <div
                className={
                  isOvertime
                    ? "h-full rounded-full bg-[#D6000D] transition-all duration-300"
                    : "h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-emerald-400 transition-all duration-300"
                }
                style={{
                  width: `${
                    effectiveCurrentLimit > 0
                      ? Math.min(100, (currentSegUsed / effectiveCurrentLimit) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>

            <p className="mt-4 text-xs font-medium tabular-nums text-slate-300 sm:text-sm">
              {isOvertime ? (
                <span className="font-bold text-red-300">
                  Lewat batas +{formatSecondsMMSS(Math.abs(currentRemaining))}
                </span>
              ) : (
                <span>
                  Sisa segmen:{" "}
                  <strong className="font-mono text-white">
                    {formatSecondsMMSS(currentRemaining)}
                  </strong>
                </span>
              )}
              <span className="mx-2.5 text-white/30">|</span>
              Total aktif:{" "}
              <strong className="font-mono text-sky-300">
                {formatSecondsMMSS(rawTotalActiveSeconds)}
              </strong>
            </p>
          </div>

          {/* Primary Controls */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {!state.isRunning ? (
              <Button
                type="button"
                size="lg"
                disabled={participants.length === 0 || isPending || state.isFinished}
                onClick={handleStart}
                className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Play className="size-4" />
                Mulai
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                onClick={handlePause}
                className="gap-2 bg-amber-600 text-white hover:bg-amber-700"
              >
                <Pause className="size-4" />
                Pause / Jeda
              </Button>
            )}

            {config.mode === "SEGMENTED" &&
            state.segmentIndex < activeSegments.length - 1 ? (
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={state.isFinished || isPending}
                onClick={handleNextSegment}
                className="gap-2 bg-white"
              >
                <SkipForward className="size-4" />
                Lanjut Segmen
              </Button>
            ) : null}

            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={state.isFinished || rawTotalActiveSeconds === 0 || isPending}
              onClick={handleFinishTotal}
              className="gap-2 border-[#2B468B] text-[#2B468B] hover:bg-[#EEF2FA]"
            >
              <Square className="size-4" />
              Selesai Total
            </Button>

            <Button
              type="button"
              size="lg"
              variant="ghost"
              disabled={isPending}
              onClick={() => setConfirmResetOpen(true)}
              className="gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <RotateCcw className="size-4" />
              Reset
            </Button>
          </div>

          {/* Summary & Confirmation Before Sending to PenaltyLog */}
          {state.isFinished ? (
            <div className="space-y-4 rounded-xl border-2 border-[#2B468B]/30 bg-[#EEF2FA]/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-bold text-[#2B468B]">
                  <CheckCircle2 className="size-4" />
                  Ringkasan Waktu — No. Urut {selectedParticipant?.code}
                </p>
                <Badge
                  className={
                    calc.calculatedPenalty > 0
                      ? "bg-[#D6000D] text-white hover:bg-[#D6000D]"
                      : "bg-emerald-600 text-white hover:bg-emerald-600"
                  }
                >
                  {calc.calculatedPenalty > 0
                    ? `Overtime −${calc.calculatedPenalty} poin`
                    : "Aman (0 penalti)"}
                </Badge>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border bg-white p-3">
                  <p className="text-[11px] text-muted-foreground">Total Waktu Aktif</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#2B2F36]">
                    {formatSecondsMMSS(adjustedTotalSeconds)}
                  </p>
                </div>
                <div className="rounded-lg border bg-white p-3">
                  <p className="text-[11px] text-muted-foreground">Overtime Dihitung</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#D6000D]">
                    {formatSecondsMMSS(calc.billableOvertimeSeconds)}
                  </p>
                </div>
                <div className="rounded-lg border bg-white p-3">
                  <p className="text-[11px] text-muted-foreground">Estimasi Denda</p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#D6000D]">
                    −{calc.calculatedPenalty}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-muted-foreground">
                  Koreksi Manual Detik:
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white px-2 text-xs"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      manualCorrectionDelta: prev.manualCorrectionDelta - 5,
                    }))
                  }
                >
                  −5 dtk
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white px-2 text-xs"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      manualCorrectionDelta: prev.manualCorrectionDelta - 1,
                    }))
                  }
                >
                  −1 dtk
                </Button>
                <Input
                  type="number"
                  className="h-7 w-20 bg-white text-center font-mono text-xs"
                  value={state.manualCorrectionDelta}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      manualCorrectionDelta: Number(e.target.value) || 0,
                    }))
                  }
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white px-2 text-xs"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      manualCorrectionDelta: prev.manualCorrectionDelta + 1,
                    }))
                  }
                >
                  +1 dtk
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white px-2 text-xs"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      manualCorrectionDelta: prev.manualCorrectionDelta + 5,
                    }))
                  }
                >
                  +5 dtk
                </Button>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={isPending}
                onClick={handleSave}
                className="w-full gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <Save className="size-4" />
                {isPending
                  ? "Menyimpan..."
                  : "Simpan Waktu & Kirim ke Penalti"}
              </Button>
            </div>
          ) : null}

          {message ? (
            <p
              role={message.type === "error" ? "alert" : "status"}
              className={
                message.type === "error"
                  ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  : "rounded-md border border-emerald-500/40 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
              }
            >
              {message.text}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* Recent Timer Logs */}
      {recentLogs.length > 0 ? (
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold">
              Riwayat Waktu Tercatat — {categoryName}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#2B2F36]">
                    No. Urut {log.participantCode}
                  </p>
                  <p className="text-muted-foreground">
                    Total {formatSecondsMMSS(log.totalActiveSeconds)} · Petugas:{" "}
                    {log.recordedBy}
                  </p>
                </div>
                <Badge
                  className={
                    log.calculatedPenalty > 0
                      ? "bg-[#D6000D] text-white tabular-nums hover:bg-[#D6000D]"
                      : "bg-emerald-600 text-white hover:bg-emerald-600"
                  }
                >
                  {log.calculatedPenalty > 0
                    ? `−${log.calculatedPenalty}`
                    : "Tepat Waktu"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        title="Reset Stopwatch?"
        description="Waktu yang sedang berjalan atau sudah diukur untuk peserta ini akan dikembalikan ke 00:00."
        confirmLabel="Ya, Reset"
        destructive
        onConfirm={() => performReset()}
      />
    </div>
  );
}
