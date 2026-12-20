"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  copyTimerConfigToCategoriesAction,
  saveTimerConfigAction,
} from "@/app/events/[id]/timer/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatSecondsMMSS,
  type TimerConfigDTO,
  type TimerMode,
  type TimerPenaltyUnit,
  type TimerRoundingMode,
  type TimerSegmentConfig,
} from "@/modules/rubric/timer";

export function TimerConfigManager({
  eventId,
  categoryName,
  initialConfig,
  otherCategories = [],
}: {
  eventId: string;
  categoryName: string;
  initialConfig: TimerConfigDTO;
  otherCategories?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyTargets, setCopyTargets] = useState<string[]>([]);

  const [mode, setMode] = useState<TimerMode>(initialConfig.mode);
  const [maxTotalMinutes, setMaxTotalMinutes] = useState(
    String(Math.floor(initialConfig.maxTotalSeconds / 60))
  );
  const [maxTotalSecondsPart, setMaxTotalSecondsPart] = useState(
    String(initialConfig.maxTotalSeconds % 60)
  );
  const [allowCarryOver, setAllowCarryOver] = useState(
    initialConfig.allowCarryOver
  );
  const [segments, setSegments] = useState<TimerSegmentConfig[]>(
    initialConfig.segments
  );
  const [gracePeriodSeconds, setGracePeriodSeconds] = useState(
    String(initialConfig.gracePeriodSeconds)
  );
  const [penaltyUnit, setPenaltyUnit] = useState<TimerPenaltyUnit>(
    initialConfig.penaltyUnit
  );
  const [penaltyUnitValue, setPenaltyUnitValue] = useState(
    String(initialConfig.penaltyUnitValue)
  );
  const [penaltyPoints, setPenaltyPoints] = useState(
    String(initialConfig.penaltyPoints)
  );
  const [roundingMode, setRoundingMode] = useState<TimerRoundingMode>(
    initialConfig.roundingMode
  );
  const [maxPenaltyPoints, setMaxPenaltyPoints] = useState(
    initialConfig.maxPenaltyPoints !== null
      ? String(initialConfig.maxPenaltyPoints)
      : ""
  );
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const computedTotalSeconds =
    mode === "SEGMENTED"
      ? segments.reduce((sum, s) => sum + s.durationSeconds, 0)
      : Math.max(0, Number(maxTotalMinutes) || 0) * 60 +
        Math.max(0, Number(maxTotalSecondsPart) || 0);

  function addSegment() {
    setSegments((prev) => [
      ...prev,
      {
        id: `seg-${Date.now()}`,
        name: `Segmen ${prev.length + 1}`,
        durationSeconds: 180,
      },
    ]);
  }

  function updateSegment(
    idx: number,
    patch: Partial<TimerSegmentConfig>
  ) {
    setSegments((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    );
  }

  function moveSegment(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= segments.length) return;
    setSegments((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  }

  function removeSegment(idx: number) {
    setSegments((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await saveTimerConfigAction(eventId, {
        categoryId: initialConfig.categoryId,
        mode,
        maxTotalSeconds: computedTotalSeconds,
        allowCarryOver,
        segments,
        gracePeriodSeconds: Number(gracePeriodSeconds) || 0,
        penaltyUnit,
        penaltyUnitValue: Number(penaltyUnitValue) || 1,
        penaltyPoints: Number(penaltyPoints) || 0,
        roundingMode,
        maxPenaltyPoints: maxPenaltyPoints.trim()
          ? Number(maxPenaltyPoints)
          : null,
      });

      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }

      setMessage({
        type: "success",
        text: `Aturan waktu untuk jenjang ${categoryName} berhasil disimpan.`,
      });
      router.refresh();
    });
  }

  function buildCurrentPayload() {
    const parsedMax =
      mode === "SEGMENTED"
        ? segments.reduce((sum, s) => sum + s.durationSeconds, 0)
        : Math.max(0, Number(maxTotalMinutes) || 0) * 60 +
          Math.max(0, Number(maxTotalSecondsPart) || 0);
    return {
      mode,
      maxTotalSeconds: parsedMax,
      allowCarryOver,
      segments,
      gracePeriodSeconds: Math.max(0, Number(gracePeriodSeconds) || 0),
      penaltyUnit,
      penaltyUnitValue: Math.max(1, Number(penaltyUnitValue) || 1),
      penaltyPoints: Math.max(0, Number(penaltyPoints) || 0),
      roundingMode,
      maxPenaltyPoints: maxPenaltyPoints.trim()
        ? Math.max(0, Number(maxPenaltyPoints) || 0)
        : null,
    };
  }

  function handleCopyToOtherCategories() {
    if (copyTargets.length === 0) return;
    setMessage(null);
    const payload = buildCurrentPayload();
    startTransition(async () => {
      const res = await copyTimerConfigToCategoriesAction(
        eventId,
        copyTargets,
        payload
      );
      setCopyOpen(false);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setCopyTargets([]);
      setMessage({
        type: "success",
        text: `Aturan waktu berhasil disalin ke ${res.copiedCount} jenjang lain.`,
      });
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSave}>
      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="text-lg">
            Aturan Waktu &amp; Penalti — {categoryName}
          </CardTitle>
          <CardDescription>
            Tentukan batas waktu tampil, mode segmen/pause transisi, serta rumus
            pengurangan poin otomatis bila peserta melewati batas.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Mode Selector */}
          <div className="space-y-2">
            <Label>Mode Stopwatch</Label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode("GLOBAL")}
                className={
                  mode === "GLOBAL"
                    ? "rounded-xl border-2 border-[#2B468B] bg-[#EEF2FA]/60 p-3.5 text-left"
                    : "rounded-xl border bg-white p-3.5 text-left hover:bg-[#F8FAFC]"
                }
              >
                <p className="text-sm font-bold text-[#2B2F36]">
                  Global (1 Stopwatch Total)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Cocok untuk lomba dengan satu batas waktu total (mis. 12 menit).
                </p>
              </button>
              <button
                type="button"
                onClick={() => setMode("SEGMENTED")}
                className={
                  mode === "SEGMENTED"
                    ? "rounded-xl border-2 border-[#2B468B] bg-[#EEF2FA]/60 p-3.5 text-left"
                    : "rounded-xl border bg-white p-3.5 text-left hover:bg-[#F8FAFC]"
                }
              >
                <p className="text-sm font-bold text-[#2B2F36]">
                  Segmented (Per Kriteria + Pause)
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Cocok untuk PBB → jeda transisi → Variasi Formasi.
                </p>
              </button>
            </div>
          </div>

          {mode === "GLOBAL" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="timer-max-min">Batas Waktu (Menit)</Label>
                <Input
                  id="timer-max-min"
                  type="number"
                  min={0}
                  max={180}
                  value={maxTotalMinutes}
                  onChange={(e) => setMaxTotalMinutes(e.target.value)}
                  disabled={isPending}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timer-max-sec">Tambahan Detik</Label>
                <Input
                  id="timer-max-sec"
                  type="number"
                  min={0}
                  max={59}
                  value={maxTotalSecondsPart}
                  onChange={(e) => setMaxTotalSecondsPart(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#2B2F36]">
                    Urutan Segmen Waktu
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total batas efektif:{" "}
                    <strong className="font-mono text-[#2B468B]">
                      {formatSecondsMMSS(computedTotalSeconds)}
                    </strong>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1 bg-white"
                  onClick={addSegment}
                  disabled={isPending}
                >
                  <Plus className="size-3.5" />
                  Tambah Segmen
                </Button>
              </div>

              <div className="space-y-2">
                {segments.map((seg, idx) => (
                  <div
                    key={seg.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2.5"
                  >
                    <span className="w-6 text-center font-mono text-xs font-bold text-muted-foreground">
                      {idx + 1}
                    </span>
                    <Input
                      className="min-w-[140px] flex-1"
                      placeholder="Nama segmen (mis. PBB)"
                      value={seg.name}
                      onChange={(e) =>
                        updateSegment(idx, { name: e.target.value })
                      }
                      disabled={isPending}
                    />
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={10}
                        max={7200}
                        className="w-24 text-right font-mono tabular-nums"
                        value={seg.durationSeconds}
                        onChange={(e) =>
                          updateSegment(idx, {
                            durationSeconds: Math.max(
                              1,
                              Number(e.target.value) || 0
                            ),
                          })
                        }
                        disabled={isPending}
                      />
                      <span className="text-xs text-muted-foreground">
                        dtk ({formatSecondsMMSS(seg.durationSeconds)})
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={idx === 0 || isPending}
                        onClick={() => moveSegment(idx, -1)}
                        aria-label="Naikkan urutan"
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        disabled={idx === segments.length - 1 || isPending}
                        onClick={() => moveSegment(idx, 1)}
                        aria-label="Turunkan urutan"
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 text-destructive hover:bg-destructive/10"
                        disabled={segments.length <= 1 || isPending}
                        onClick={() => removeSegment(idx)}
                        aria-label="Hapus segmen"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <label
                htmlFor="timer-carry-over"
                className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-white p-3"
              >
                <Checkbox
                  id="timer-carry-over"
                  checked={allowCarryOver}
                  onCheckedChange={(checked) =>
                    setAllowCarryOver(checked === true)
                  }
                  disabled={isPending}
                />
                <div>
                  <p className="text-xs font-semibold text-[#2B2F36]">
                    Carry-Over Sisa Waktu Antar Segmen
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Jika aktif, sisa waktu dari segmen 1 otomatis ditambahkan ke
                    jatah segmen berikutnya (mis. PBB sisa 01:30 → Vafor jadi
                    04:30).
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Penalty Formula */}
          <div className="grid gap-4 border-t pt-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="timer-grace">Toleransi (Detik)</Label>
              <Input
                id="timer-grace"
                type="number"
                min={0}
                max={300}
                value={gracePeriodSeconds}
                onChange={(e) => setGracePeriodSeconds(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timer-unit">Satuan Keterlambatan</Label>
              <select
                id="timer-unit"
                value={penaltyUnit}
                onChange={(e) =>
                  setPenaltyUnit(e.target.value as TimerPenaltyUnit)
                }
                disabled={isPending}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
              >
                <option value="MINUTE">Per 1 Menit</option>
                <option value="SECOND">Per 1 Detik</option>
                <option value="CUSTOM_SECONDS">Per X Detik</option>
              </select>
            </div>

            {penaltyUnit === "CUSTOM_SECONDS" ? (
              <div className="space-y-1.5">
                <Label htmlFor="timer-unit-val">Nilai X (Detik)</Label>
                <Input
                  id="timer-unit-val"
                  type="number"
                  min={1}
                  max={600}
                  value={penaltyUnitValue}
                  onChange={(e) => setPenaltyUnitValue(e.target.value)}
                  disabled={isPending}
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="timer-points">Potongan Poin per Satuan</Label>
              <Input
                id="timer-points"
                type="number"
                step="0.5"
                min={0}
                value={penaltyPoints}
                onChange={(e) => setPenaltyPoints(e.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timer-rounding">Pembulatan Overtime</Label>
              <select
                id="timer-rounding"
                value={roundingMode}
                onChange={(e) =>
                  setRoundingMode(e.target.value as TimerRoundingMode)
                }
                disabled={isPending}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
              >
                <option value="CEIL">Bulatkan ke Atas (CEIL)</option>
                <option value="FLOOR">Bulatkan ke Bawah (FLOOR)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timer-max-pen">Maks. Denda (Opsional)</Label>
              <Input
                id="timer-max-pen"
                type="number"
                step="0.5"
                min={0}
                placeholder="Tanpa batas"
                value={maxPenaltyPoints}
                onChange={(e) => setMaxPenaltyPoints(e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>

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

        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t bg-[#F8FAFC] pt-4">
          {otherCategories.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                setCopyTargets(otherCategories.map((c) => c.id));
                setCopyOpen(true);
              }}
              className="gap-1.5 bg-white"
            >
              <Copy className="size-4" />
              Salin ke Jenjang Lain
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="submit"
            disabled={isPending}
            className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
          >
            <Save className="size-4" />
            {isPending ? "Menyimpan..." : "Simpan Aturan Waktu"}
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={copyOpen} onOpenChange={setCopyOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Salin Aturan Waktu ke Jenjang Lain</DialogTitle>
            <DialogDescription>
              Salin pengaturan waktu, segmen, dan rumus denda{" "}
              <strong>{categoryName}</strong> ke jenjang lain agar panitia
              tidak perlu menginput ulang.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Pilih jenjang tujuan:
              </span>
              <button
                type="button"
                className="text-xs font-semibold text-[#2B468B] hover:underline"
                onClick={() =>
                  setCopyTargets(
                    copyTargets.length === otherCategories.length
                      ? []
                      : otherCategories.map((c) => c.id)
                  )
                }
              >
                {copyTargets.length === otherCategories.length
                  ? "Batal Pilih Semua"
                  : "Pilih Semua"}
              </button>
            </div>
            <div className="space-y-2">
              {otherCategories.map((c) => {
                const checked = copyTargets.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border bg-[#F8FAFC] px-3 py-2 text-sm font-medium text-[#2B2F36]"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(val) =>
                        setCopyTargets((prev) =>
                          val
                            ? [...prev, c.id]
                            : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                    <span>{c.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCopyOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending || copyTargets.length === 0}
              onClick={handleCopyToOtherCategories}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Copy className="size-4" />
              {isPending
                ? "Menyalin..."
                : `Salin ke ${copyTargets.length} Jenjang`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
