"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Save,
} from "lucide-react";
import { submitJudgeScoreAction } from "@/app/juri/actions";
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
  name: string;
  code: string;
  categoryName: string;
  existingScores: Record<string, number>;
  existingNotes: string;
  existingTotal: number | null;
}

export function JudgeScoreForm({
  participant,
  rubric,
  nextParticipant,
}: {
  participant: JudgeScoreParticipantInfo;
  rubric: CategoryRubricConfig | null;
  nextParticipant: { id: string; code: string; name: string } | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (!rubric) return init;
    for (const section of rubric.sections) {
      for (const item of section.items) {
        const val = participant.existingScores[item.id];
        init[item.id] = val !== undefined ? String(val) : "";
      }
    }
    return init;
  });
  const [notes, setNotes] = useState<string>(participant.existingNotes);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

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

      if (goNext && nextParticipant) {
        router.push(`/juri/nilai/${nextParticipant.id}`);
        return;
      }

      setMessage({
        type: "success",
        text: `Nilai ${participant.name} berhasil disimpan (Total: ${result.totalScore.toFixed(2)}).`,
      });
    });
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    saveScore(false);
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
                <Badge variant="outline" className="font-mono text-[11px]">
                  {participant.code}
                </Badge>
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
              </div>
              <CardTitle className="mt-1 truncate text-lg sm:text-xl">
                {participant.name}
              </CardTitle>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-[11px] text-muted-foreground">Terisi</p>
                <p className="text-sm font-semibold tabular-nums text-[#2B2F36]">
                  {filledItems}/{totalItems} item
                </p>
              </div>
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
