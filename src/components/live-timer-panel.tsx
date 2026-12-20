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

  const [state, setState] = useState<PersistedTimerState>(() => {
    const empty: PersistedTimerState = {
      participantId: participants[0]?.id ?? "",
      segmentIndex: 0,
      segmentAccumulated: activeSegments.map(() => 0),
      isRunning: false,
      startedAtMs: null,
      isFinished: false,
      manualCorrectionDelta: 0,
    };
    if (typeof window === "undefined") return empty;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return empty;
      const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
      const validPid = participants.some((p) => p.id === parsed.participantId)
        ? parsed.participantId!
        : (participants[0]?.id ?? "");
      const arr = activeSegments.map((_, i) =>
        Math.max(0, Number(parsed.segmentAccumulated?.[i] ?? 0))
      );
      return {
        participantId: validPid,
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
  });

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const hydratedRef = useRef(false);

  // Persist timer state to localStorage so accidental refreshes never lose elapsed time
  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey, state]);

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
              value={state.participantId}
              disabled={state.isRunning || isPending}
              onChange={(e) => performReset(e.target.value)}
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

          {/* Giant Stopwatch Display */}
          <div
            className={
              isOvertime
                ? "rounded-2xl border-2 border-[#D6000D] bg-white px-4 py-8 text-center"
                : "rounded-2xl border-2 border-[#2B468B]/20 bg-[#F8FAFC] px-4 py-8 text-center"
            }
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {currentSeg.name}
              {carryOverBonus !== 0 ? (
                <span className="ml-2 text-[#2B468B]">
                  (Jatah: {formatSecondsMMSS(currentSeg.durationSeconds)}{" "}
                  {carryOverBonus > 0 ? "+" : "−"}{" "}
                  {formatSecondsMMSS(Math.abs(carryOverBonus))} ={" "}
                  {formatSecondsMMSS(effectiveCurrentLimit)})
                </span>
              ) : (
                <span className="ml-2">
                  (Batas {formatSecondsMMSS(effectiveCurrentLimit)})
                </span>
              )}
            </p>

            <p
              className={
                isOvertime
                  ? "mt-2 font-mono text-6xl font-extrabold tracking-tight tabular-nums text-[#D6000D] sm:text-7xl"
                  : "mt-2 font-mono text-6xl font-extrabold tracking-tight tabular-nums text-[#2B2F36] sm:text-7xl"
              }
            >
              {formatSecondsMMSS(currentSegUsed)}
            </p>

            <p className="mt-2 text-sm font-medium tabular-nums text-muted-foreground">
              {isOvertime ? (
                <span className="font-bold text-[#D6000D]">
                  Lewat batas {formatSecondsMMSS(Math.abs(currentRemaining))}
                </span>
              ) : (
                <span>
                  Sisa jatah segmen: <strong>{formatSecondsMMSS(currentRemaining)}</strong>
                </span>
              )}
              <span className="mx-2">&middot;</span>
              Total aktif:{" "}
              <strong className="font-mono text-[#2B468B]">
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
