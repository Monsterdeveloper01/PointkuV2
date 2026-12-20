"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  MinusCircle,
  Plus,
  Save,
} from "lucide-react";
import {
  submitJudgePenaltyAction,
  submitJudgeScoreAction,
} from "@/app/juri/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  calculateCategoryRubricScore,
  type CategoryRubricConfig,
} from "@/modules/rubric";

export interface JudgeScoreParticipantInfo {
  id: string;
  code: string;
  categoryId: string;
  categoryName: string;
  existingScores: Record<string, number>;
  existingNotes: string;
  existingTotal: number | null;
}

export interface JudgeInlinePenaltyRule {
  id: string;
  name: string;
  pointsPerUnit: number;
  unitLabel: string;
}

export interface JudgeInlinePenaltyLog {
  id: string;
  label: string;
  qty: number;
  totalDeduction: number;
  note: string | null;
  recordedBy: string;
}

export interface JudgeInlinePenaltyConfig {
  judgeName: string;
  rules: JudgeInlinePenaltyRule[];
  logs: JudgeInlinePenaltyLog[];
}

export function JudgeScoreForm({
  participant,
  rubric,
  nextParticipant,
  penaltyConfig = null,
}: {
  participant: JudgeScoreParticipantInfo;
  rubric: CategoryRubricConfig | null;
  nextParticipant: { id: string; code: string } | null;
  penaltyConfig?: JudgeInlinePenaltyConfig | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isPenaltyPending, startPenaltyTransition] = useTransition();
  const draftKey = `pointku-judge-draft:${participant.id}`;
  const draftLoadedRef = useRef(true);

  const readDraft = () => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return null;
      return JSON.parse(raw) as {
        scoreInputs?: Record<string, string>;
        notes?: string;
      };
    } catch {
      return null;
    }
  };

  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (rubric) {
      for (const section of rubric.sections) {
        for (const item of section.items) {
          const val = participant.existingScores[item.id];
          init[item.id] = val !== undefined ? String(val) : "";
        }
      }
    }
    const draft = readDraft();
    if (draft?.scoreInputs && typeof draft.scoreInputs === "object") {
      return { ...init, ...draft.scoreInputs };
    }
    return init;
  });
  const [notes, setNotes] = useState<string>(() => {
    const draft = readDraft();
    return typeof draft?.notes === "string"
      ? draft.notes
      : participant.existingNotes;
  });
  const [draftRestored, setDraftRestored] = useState<boolean>(() =>
    Boolean(readDraft())
  );

  // Auto-save draft locally on every change
  useEffect(() => {
    if (!draftLoadedRef.current) return;
    try {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({ scoreInputs, notes, updatedAt: Date.now() })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [draftKey, scoreInputs, notes]);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Inline penalty state (same page, above Catatan Juri)
  const penaltyRules = penaltyConfig?.rules ?? [];
  const [penaltyLogs, setPenaltyLogs] = useState<JudgeInlinePenaltyLog[]>(
    penaltyConfig?.logs ?? []
  );
  const [penaltyMode, setPenaltyMode] = useState<"PRESET" | "MANUAL">(
    penaltyRules.length > 0 ? "PRESET" : "MANUAL"
  );
  const [penaltyRuleId, setPenaltyRuleId] = useState(penaltyRules[0]?.id ?? "");
  const [manualLabel, setManualLabel] = useState("");
  const [manualPoints, setManualPoints] = useState("10");
  const [penaltyQty, setPenaltyQty] = useState(1);
  const [penaltyNote, setPenaltyNote] = useState("");
  const [penaltyMessage, setPenaltyMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const effectivePenaltyMode =
    penaltyRules.length === 0 && penaltyMode === "PRESET"
      ? "MANUAL"
      : penaltyMode;
  const selectedPenaltyRule = penaltyRules.find((r) => r.id === penaltyRuleId);
  const penaltyPreview =
    Math.round(
      Math.max(
        0,
        effectivePenaltyMode === "PRESET"
          ? (selectedPenaltyRule?.pointsPerUnit ?? 0)
          : Number(manualPoints) || 0
      ) *
        Math.max(1, penaltyQty) *
        100
    ) / 100;
  const totalParticipantPenalty = penaltyLogs.reduce(
    (sum, log) => sum + log.totalDeduction,
    0
  );

  const totalItems = rubric
    ? rubric.sections.reduce((acc, s) => acc + s.items.length, 0)
    : 0;
  const filledItems = rubric
    ? rubric.sections.reduce(
        (acc, s) =>
          acc +
          s.items.filter((it) => {
            const raw = scoreInputs[it.id];
            return raw !== undefined && raw !== "" && Number.isFinite(Number(raw));
          }).length,
        0
      )
    : 0;

  const numericScores: Record<string, number> = {};
  if (rubric) {
    for (const section of rubric.sections) {
      for (const item of section.items) {
        const val = Number(scoreInputs[item.id]);
        numericScores[item.id] = Number.isFinite(val) ? val : 0;
      }
    }
  }
  const previewTotal = rubric
    ? calculateCategoryRubricScore(rubric, numericScores)
    : 0;

  function saveScore(goNext: boolean) {
    setMessage(null);
    startTransition(async () => {
      const result = await submitJudgeScoreAction({
        participantId: participant.id,
        scores: scoreInputs,
        notes,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      // Clear local draft only after server confirms save
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
      setDraftRestored(false);

      if (goNext && nextParticipant) {
        router.push(`/juri/nilai/${nextParticipant.id}`);
        return;
      }

      setMessage({
        type: "success",
        text: `Nilai No. Urut ${participant.code} berhasil disimpan (Total: ${result.totalScore.toFixed(2)}).`,
      });
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    saveScore(false);
  }

  function handleRecordPenalty() {
    if (!penaltyConfig) return;
    setPenaltyMessage(null);

    const isPreset = effectivePenaltyMode === "PRESET";
    if (isPreset && !selectedPenaltyRule) {
      setPenaltyMessage({ type: "error", text: "Pilih preset pelanggaran." });
      return;
    }

    startPenaltyTransition(async () => {
      const result = await submitJudgePenaltyAction({
        categoryId: participant.categoryId,
        participantId: participant.id,
        ruleId: isPreset ? selectedPenaltyRule?.id : null,
        label: isPreset ? selectedPenaltyRule?.name : manualLabel,
        pointsPerUnit: isPreset
          ? selectedPenaltyRule?.pointsPerUnit
          : manualPoints,
        qty: penaltyQty,
        note: penaltyNote,
      });

      if (!result.ok) {
        setPenaltyMessage({ type: "error", text: result.error });
        return;
      }

      const newLog: JudgeInlinePenaltyLog = {
        id: result.logId,
        label: isPreset
          ? (selectedPenaltyRule?.name ?? "Pelanggaran")
          : manualLabel.trim(),
        qty: penaltyQty,
        totalDeduction: result.totalDeduction,
        note: penaltyNote.trim() || null,
        recordedBy: penaltyConfig.judgeName,
      };
      setPenaltyLogs((prev) => [newLog, ...prev]);
      setPenaltyQty(1);
      setPenaltyNote("");
      if (!isPreset) {
        setManualLabel("");
      }
      setPenaltyMessage({
        type: "success",
        text: `Pengurangan poin −${result.totalDeduction} dicatat untuk No. Urut ${participant.code}.`,
      });
    });
  }

  return (
    <div className="space-y-5">
      {/* Top navigation & participant banner */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 pl-1">
          <Link href="/juri">
            <ArrowLeft className="size-4" />
            Kembali ke Daftar Peserta
          </Link>
        </Button>

        <span className="text-xs font-medium text-[#2B468B]">
          Langkah 3 dari 3 &middot; Pengisian Nilai
        </span>
      </div>

      {/* Sticky Participant Summary Bar */}
      <Card className="sticky top-16 z-30 border-border/80 bg-white/95 shadow-xs backdrop-blur supports-[backdrop-filter]:bg-white/90">
        <CardHeader className="py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="secondary"
                  className="bg-[#EEF2FA] text-[10px] font-semibold text-[#2B468B]"
                >
                  {participant.categoryName}
                </Badge>
                {participant.existingTotal !== null ? (
                  <Badge className="gap-1 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600">
                    <CheckCircle2 className="size-3" />
                    Sudah dinilai
                  </Badge>
                ) : null}
                {draftRestored ? (
                  <Badge
                    variant="outline"
                    className="border-amber-300 bg-amber-50 text-[10px] text-amber-800"
                  >
                    Draf dipulihkan
                  </Badge>
                ) : null}
              </div>
              <CardTitle className="mt-1 truncate font-mono text-lg tabular-nums sm:text-xl">
                No. Urut {participant.code}
              </CardTitle>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-[11px] text-muted-foreground">Terisi</p>
                <p className="text-sm font-semibold tabular-nums text-[#2B2F36]">
                  {filledItems}/{totalItems} item
                </p>
              </div>
              {penaltyConfig && totalParticipantPenalty > 0 ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-right">
                  <p className="text-[10px] font-medium text-[#D6000D]">
                    Penalti
                  </p>
                  <p className="text-lg leading-tight font-bold tabular-nums text-[#D6000D]">
                    −{totalParticipantPenalty}
                  </p>
                </div>
              ) : null}
              <div className="rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA] px-3.5 py-1.5 text-right">
                <p className="text-[10px] font-medium text-[#2B468B]">
                  Total Skor{" "}
                  {rubric?.weightMode === "PERCENTAGE" ? "(%)" : "Berbobot"}
                </p>
                <p className="text-2xl leading-tight font-bold tabular-nums text-[#2B468B]">
                  {previewTotal.toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {!rubric || rubric.sections.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-12 text-center text-sm text-muted-foreground">
            <p>
              Panitia belum mengatur rubrik atau menugaskan kriteria kepada Anda
              pada jenjang <strong>{participant.categoryName}</strong>.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/juri">Kembali ke Daftar Peserta</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {rubric.sections.map((section, sIdx) => (
            <Card key={section.id} className="overflow-hidden">
              <CardHeader className="border-b bg-[#F8FAFC] py-3.5">
                <CardTitle className="text-base text-[#2B2F36]">
                  {sIdx + 1}. {section.title}
                </CardTitle>
                {section.description ? (
                  <p className="text-xs text-muted-foreground">
                    {section.description}
                  </p>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {section.items.map((item) => {
                  const currentRaw = scoreInputs[item.id] ?? "";
                  const currentNum =
                    currentRaw !== "" ? Number(currentRaw) : null;
                  const weightLabel =
                    rubric.weightMode === "PERCENTAGE"
                      ? `Bobot ${item.weight}%`
                      : `×${item.weight}`;

                  return (
                    <div
                      key={item.id}
                      className="space-y-3 rounded-xl border bg-white p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Label className="text-sm font-semibold">
                              {item.label}
                            </Label>
                            <Badge variant="secondary" className="text-[10px]">
                              {weightLabel}
                            </Badge>
                          </div>
                          {item.description ? (
                            <p className="text-xs text-muted-foreground">
                              {item.description}
                            </p>
                          ) : null}
                        </div>

                        {currentNum !== null && Number.isFinite(currentNum) ? (
                          <Badge className="bg-[#2B468B] text-white tabular-nums hover:bg-[#2B468B]">
                            Nilai: {currentNum}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Belum dipilih</Badge>
                        )}
                      </div>

                      {item.scoringType === "TIERED" ? (
                        <div className="grid gap-2.5 sm:grid-cols-3">
                          {(item.tiers ?? []).map((tier) => (
                            <div
                              key={tier.id}
                              className="space-y-2 rounded-lg bg-muted/40 p-3"
                            >
                              <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                {tier.label}
                              </p>
                              <div className="flex flex-wrap justify-center gap-1.5">
                                {tier.values.map((val) => {
                                  const selected =
                                    currentNum !== null && currentNum === val;
                                  return (
                                    <button
                                      key={val}
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        setScoreInputs((prev) => ({
                                          ...prev,
                                          [item.id]: String(val),
                                        }))
                                      }
                                      className={cn(
                                        "min-h-11 min-w-11 rounded-lg border px-3 text-sm font-semibold tabular-nums transition-colors active:scale-95",
                                        selected
                                          ? "border-[#2B468B] bg-[#2B468B] text-white shadow-xs"
                                          : "border-input bg-background hover:border-[#2B468B]/40 hover:bg-accent"
                                      )}
                                    >
                                      {val}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <input
                            type="range"
                            min={item.minScore ?? 0}
                            max={item.maxScore ?? 100}
                            step="1"
                            value={
                              currentNum !== null && Number.isFinite(currentNum)
                                ? currentNum
                                : (item.minScore ?? 0)
                            }
                            onChange={(e) =>
                              setScoreInputs((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            disabled={isPending}
                            className="h-2 flex-1 cursor-pointer accent-[#2B468B]"
                          />
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              inputMode="decimal"
                              step="0.01"
                              min={item.minScore ?? 0}
                              max={item.maxScore ?? 100}
                              placeholder={`${item.minScore ?? 0}–${item.maxScore ?? 100}`}
                              value={currentRaw}
                              onChange={(e) =>
                                setScoreInputs((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              disabled={isPending}
                              className="w-24 text-right font-mono tabular-nums"
                              required
                            />
                            <span className="text-xs text-muted-foreground tabular-nums">
                              ({item.minScore ?? 0}–{item.maxScore ?? 100})
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}

          {penaltyConfig ? (
            <Card className="overflow-hidden border-red-200/80">
              <CardHeader className="border-b border-red-100 bg-red-50/60 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
                    <MinusCircle className="size-4 text-[#D6000D]" />
                    Pengurangan Poin (Penalti)
                  </CardTitle>
                  {totalParticipantPenalty > 0 ? (
                    <Badge className="bg-[#D6000D] text-white tabular-nums hover:bg-[#D6000D]">
                      Total: −{totalParticipantPenalty}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="border-red-200 bg-white text-[11px] text-muted-foreground"
                    >
                      Belum ada penalti
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Opsional — langsung catat pengurangan nilai untuk{" "}
                  <strong>No. Urut {participant.code}</strong> tanpa pindah
                  halaman.
                </p>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                <div className="inline-flex rounded-lg border bg-[#F8FAFC] p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      effectivePenaltyMode === "PRESET" ? "default" : "ghost"
                    }
                    className="h-8 px-3 text-xs"
                    onClick={() => setPenaltyMode("PRESET")}
                    disabled={penaltyRules.length === 0 || isPenaltyPending}
                  >
                    Preset Pelanggaran
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      effectivePenaltyMode === "MANUAL" ? "default" : "ghost"
                    }
                    className="h-8 px-3 text-xs"
                    onClick={() => setPenaltyMode("MANUAL")}
                    disabled={isPenaltyPending}
                  >
                    Manual
                  </Button>
                </div>

                {effectivePenaltyMode === "PRESET" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="inline-pen-rule">Jenis Pelanggaran</Label>
                    <select
                      id="inline-pen-rule"
                      value={penaltyRuleId}
                      onChange={(e) => setPenaltyRuleId(e.target.value)}
                      disabled={isPenaltyPending}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none"
                    >
                      {penaltyRules.map((rule) => (
                        <option key={rule.id} value={rule.id}>
                          {rule.name} (−{rule.pointsPerUnit}/{rule.unitLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-[1fr_130px]">
                    <div className="space-y-1.5">
                      <Label htmlFor="inline-pen-label">
                        Nama Pelanggaran
                      </Label>
                      <Input
                        id="inline-pen-label"
                        placeholder="Contoh: Melewati garis batas"
                        value={manualLabel}
                        onChange={(e) => setManualLabel(e.target.value)}
                        disabled={isPenaltyPending}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="inline-pen-points">Potongan / Unit</Label>
                      <Input
                        id="inline-pen-points"
                        type="number"
                        inputMode="decimal"
                        min="0.01"
                        step="0.01"
                        value={manualPoints}
                        onChange={(e) => setManualPoints(e.target.value)}
                        disabled={isPenaltyPending}
                        className="text-right font-mono tabular-nums"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="space-y-1.5">
                    <Label>Jumlah Kejadian</Label>
                    <div className="inline-flex items-center gap-1.5 rounded-lg border bg-[#F8FAFC] p-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() =>
                          setPenaltyQty((q) => Math.max(1, q - 1))
                        }
                        disabled={isPenaltyPending || penaltyQty <= 1}
                        aria-label="Kurangi jumlah"
                      >
                        <Minus className="size-4" />
                      </Button>
                      <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums">
                        {penaltyQty}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() =>
                          setPenaltyQty((q) => Math.min(999, q + 1))
                        }
                        disabled={isPenaltyPending}
                        aria-label="Tambah jumlah"
                      >
                        <Plus className="size-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <Label htmlFor="inline-pen-note">
                      Catatan{" "}
                      {effectivePenaltyMode === "MANUAL"
                        ? "(wajib)"
                        : "(opsional)"}
                    </Label>
                    <Input
                      id="inline-pen-note"
                      placeholder={
                        effectivePenaltyMode === "MANUAL"
                          ? "Alasan pengurangan poin..."
                          : "Keterangan singkat..."
                      }
                      value={penaltyNote}
                      onChange={(e) => setPenaltyNote(e.target.value)}
                      disabled={isPenaltyPending}
                    />
                  </div>

                  <Button
                    type="button"
                    onClick={handleRecordPenalty}
                    disabled={isPenaltyPending}
                    className="gap-1.5 bg-[#D6000D] text-white hover:bg-[#B5000B]"
                  >
                    <MinusCircle className="size-4" />
                    {isPenaltyPending
                      ? "Mencatat..."
                      : `Catat Penalti (−${penaltyPreview})`}
                  </Button>
                </div>

                {penaltyMessage ? (
                  <p
                    role={penaltyMessage.type === "error" ? "alert" : "status"}
                    className={
                      penaltyMessage.type === "error"
                        ? "rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                        : "rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700"
                    }
                  >
                    {penaltyMessage.text}
                  </p>
                ) : null}

                {penaltyLogs.length > 0 ? (
                  <div className="space-y-1.5 border-t pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Penalti Tercatat ({penaltyLogs.length})
                    </p>
                    <div className="space-y-1.5">
                      {penaltyLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-start justify-between gap-2 rounded-lg border bg-[#F8FAFC] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#2B2F36]">
                              {log.label}{" "}
                              <span className="font-normal text-muted-foreground">
                                (×{log.qty})
                              </span>
                            </p>
                            {log.note ? (
                              <p className="italic text-muted-foreground">
                                “{log.note}”
                              </p>
                            ) : null}
                            <p className="text-[10px] text-muted-foreground">
                              Dicatat oleh {log.recordedBy}
                            </p>
                          </div>
                          <Badge className="shrink-0 bg-[#D6000D] text-[11px] text-white tabular-nums hover:bg-[#D6000D]">
                            −{log.totalDeduction}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardContent className="space-y-2 pt-5">
              <Label htmlFor="judge-notes" className="text-sm font-medium">
                Catatan Juri (opsional)
              </Label>
              <Textarea
                id="judge-notes"
                rows={3}
                maxLength={500}
                placeholder="Catatan singkat atau masukan untuk peserta..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={isPending}
              />
            </CardContent>

            <CardFooter className="flex flex-col items-stretch justify-between gap-3 border-t bg-[#F8FAFC] pt-4 sm:flex-row sm:items-center">
              <div className="text-sm">
                {message ? (
                  <p
                    role={message.type === "error" ? "alert" : "status"}
                    className={
                      message.type === "error"
                        ? "font-medium text-destructive"
                        : "font-medium text-emerald-700"
                    }
                  >
                    {message.text}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Terisi{" "}
                    <strong className="text-foreground">
                      {filledItems}/{totalItems}
                    </strong>{" "}
                    sub-kriteria. Skor tersimpan langsung ke rekap panitia.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="submit"
                  variant={nextParticipant ? "outline" : "default"}
                  disabled={isPending}
                  className={
                    nextParticipant
                      ? "gap-1.5"
                      : "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  }
                >
                  <Save className="size-4" />
                  {isPending
                    ? "Menyimpan..."
                    : participant.existingTotal !== null
                      ? "Perbarui Nilai"
                      : "Simpan Nilai"}
                </Button>

                {nextParticipant ? (
                  <Button
                    type="button"
                    disabled={isPending}
                    onClick={() => saveScore(true)}
                    className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  >
                    Simpan &amp; Berikutnya
                    <ArrowRight className="size-4" />
                  </Button>
                ) : null}
              </div>
            </CardFooter>
          </Card>
        </form>
      )}
    </div>
  );
}
