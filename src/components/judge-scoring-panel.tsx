"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogOut, Save } from "lucide-react";
import {
  leaveJudgePortalAction,
  submitJudgeScoreAction,
} from "@/app/juri/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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

export interface JudgeCategoryOption {
  id: string;
  name: string;
}

export interface JudgeParticipantView {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  categoryName: string;
  existingScore: {
    totalScore: number;
    scores: Record<string, number>;
    notes: string;
  } | null;
}

function buildInitialScoreInputs(
  participant: JudgeParticipantView | null,
  config: CategoryRubricConfig | undefined
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!config) return result;
  for (const section of config.sections) {
    for (const item of section.items) {
      const existing = participant?.existingScore?.scores[item.id];
      result[item.id] = existing !== undefined ? String(existing) : "";
    }
  }
  return result;
}

export function JudgeScoringPanel({
  eventTitle,
  judgeName,
  rubricEnabled,
  allowedCategories,
  rubricByCategory,
  participants,
}: {
  eventTitle: string;
  judgeName: string;
  rubricEnabled: boolean;
  allowedCategories: JudgeCategoryOption[];
  rubricByCategory: Record<string, CategoryRubricConfig>;
  participants: JudgeParticipantView[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    allowedCategories[0]?.id ?? ""
  );

  const visibleParticipants = activeCategoryId
    ? participants.filter((p) => p.categoryId === activeCategoryId)
    : participants;

  const [selectedId, setSelectedId] = useState<string | null>(
    visibleParticipants[0]?.id ?? null
  );

  const selectedParticipant =
    visibleParticipants.find((p) => p.id === selectedId) ??
    visibleParticipants[0] ??
    null;

  const activeRubric = selectedParticipant
    ? rubricByCategory[selectedParticipant.categoryId]
    : undefined;

  const [scoreInputs, setScoreInputs] = useState<Record<string, string>>(() =>
    buildInitialScoreInputs(selectedParticipant, activeRubric)
  );
  const [notes, setNotes] = useState<string>(
    selectedParticipant?.existingScore?.notes ?? ""
  );
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const scoredCount = participants.filter((p) => p.existingScore !== null).length;

  const numericScores: Record<string, number> = {};
  if (activeRubric) {
    for (const section of activeRubric.sections) {
      for (const item of section.items) {
        const val = Number(scoreInputs[item.id]);
        numericScores[item.id] = Number.isFinite(val) ? val : 0;
      }
    }
  }
  const previewTotal = activeRubric
    ? calculateCategoryRubricScore(activeRubric, numericScores)
    : 0;

  function switchCategory(categoryId: string) {
    setActiveCategoryId(categoryId);
    const nextList = participants.filter((p) => p.categoryId === categoryId);
    const nextParticipant = nextList[0] ?? null;
    setSelectedId(nextParticipant?.id ?? null);
    setScoreInputs(
      buildInitialScoreInputs(nextParticipant, rubricByCategory[categoryId])
    );
    setNotes(nextParticipant?.existingScore?.notes ?? "");
    setMessage(null);
  }

  function selectParticipant(participant: JudgeParticipantView) {
    setSelectedId(participant.id);
    setScoreInputs(
      buildInitialScoreInputs(
        participant,
        rubricByCategory[participant.categoryId]
      )
    );
    setNotes(participant.existingScore?.notes ?? "");
    setMessage(null);
  }

  function handleSaveScore(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedParticipant) return;
    setMessage(null);

    startTransition(async () => {
      const result = await submitJudgeScoreAction({
        participantId: selectedParticipant.id,
        scores: scoreInputs,
        notes,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setMessage({
        type: "success",
        text: `Nilai ${selectedParticipant.name} tersimpan (Total: ${result.totalScore.toFixed(2)}).`,
      });
      router.refresh();
    });
  }

  function handleLeave() {
    startTransition(async () => {
      await leaveJudgePortalAction();
      router.refresh();
    });
  }

  const activeCategoryName =
    allowedCategories.find((c) => c.id === activeCategoryId)?.name ?? "";

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl">{eventTitle}</CardTitle>
            <CardDescription>
              Juri:{" "}
              <span className="font-medium text-foreground">{judgeName}</span>{" "}
              &middot; Progres: {scoredCount}/{participants.length} peserta dinilai
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 self-start sm:self-auto"
            onClick={handleLeave}
            disabled={isPending}
          >
            <LogOut className="size-4" />
            Keluar
          </Button>
        </CardHeader>

        {allowedCategories.length > 0 ? (
          <CardContent className="flex flex-wrap gap-2 border-t pt-4">
            {allowedCategories.map((cat) => {
              const catParticipants = participants.filter(
                (p) => p.categoryId === cat.id
              );
              const catScored = catParticipants.filter(
                (p) => p.existingScore !== null
              ).length;
              const isActive = cat.id === activeCategoryId;
              return (
                <Button
                  key={cat.id}
                  type="button"
                  size="sm"
                  variant={isActive ? "default" : "outline"}
                  className="gap-1.5"
                  onClick={() => switchCategory(cat.id)}
                >
                  {cat.name}
                  <Badge
                    variant={isActive ? "secondary" : "outline"}
                    className="text-[10px] tabular-nums"
                  >
                    {catScored}/{catParticipants.length}
                  </Badge>
                </Button>
              );
            })}
          </CardContent>
        ) : null}
      </Card>

      {!rubricEnabled ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Modul Rubrik &amp; Bobot tidak aktif pada event ini. Hubungi panitia.
          </CardContent>
        </Card>
      ) : allowedCategories.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Belum ada jenjang/divisi yang dapat Anda nilai. Hubungi panitia.
          </CardContent>
        </Card>
      ) : visibleParticipants.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Belum ada peserta terdaftar pada jenjang{" "}
            <strong>{activeCategoryName}</strong>.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Peserta — {activeCategoryName}
              </CardTitle>
              <CardDescription>Pilih peserta untuk memberi nilai.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {visibleParticipants.map((participant) => {
                const active = participant.id === selectedParticipant?.id;
                return (
                  <button
                    key={participant.id}
                    type="button"
                    onClick={() => selectParticipant(participant)}
                    className={
                      active
                        ? "flex w-full flex-col gap-1.5 rounded-lg border border-primary bg-primary/5 p-3 text-left"
                        : "flex w-full flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {participant.code}
                      </span>
                      {participant.existingScore !== null ? (
                        <Badge variant="default" className="gap-1 text-[10px] tabular-nums">
                          <CheckCircle2 className="size-3" />
                          {participant.existingScore.totalScore.toFixed(2)}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Belum dinilai
                        </Badge>
                      )}
                    </div>
                    <span className="text-sm font-medium">
                      {participant.name}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            {selectedParticipant ? (
              !activeRubric || activeRubric.sections.length === 0 ? (
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Panitia belum mengatur rubrik penilaian untuk jenjang{" "}
                  <strong>{selectedParticipant.categoryName}</strong>.
                </CardContent>
              ) : (
                <form onSubmit={handleSaveScore}>
                  <CardHeader className="space-y-1 border-b">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            {selectedParticipant.code}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {selectedParticipant.categoryName}
                          </Badge>
                        </div>
                        <CardTitle className="mt-1 text-lg">
                          {selectedParticipant.name}
                        </CardTitle>
                      </div>
                      <div className="rounded-lg border bg-muted/50 px-3 py-1.5 text-right">
                        <p className="text-[11px] text-muted-foreground">
                          Total Skor{" "}
                          {activeRubric.weightMode === "PERCENTAGE"
                            ? "(%)"
                            : "Berbobot"}
                        </p>
                        <p className="text-2xl font-bold tabular-nums">
                          {previewTotal.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-6 pt-5">
                    {activeRubric.sections.map((section, sIdx) => (
                      <section key={section.id} className="space-y-3">
                        <div className="border-b pb-2">
                          <h3 className="text-base font-semibold">
                            {sIdx + 1}. {section.title}
                          </h3>
                          {section.description ? (
                            <p className="text-xs text-muted-foreground">
                              {section.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="space-y-4">
                          {section.items.map((item) => {
                            const currentRaw = scoreInputs[item.id] ?? "";
                            const currentNum =
                              currentRaw !== "" ? Number(currentRaw) : null;
                            const weightLabel =
                              activeRubric.weightMode === "PERCENTAGE"
                                ? `Bobot ${item.weight}%`
                                : `×${item.weight}`;

                            return (
                              <div
                                key={item.id}
                                className="space-y-3 rounded-lg border p-3.5"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Label className="text-sm font-medium">
                                        {item.label}
                                      </Label>
                                      <Badge
                                        variant="secondary"
                                        className="text-[10px]"
                                      >
                                        {weightLabel}
                                      </Badge>
                                    </div>
                                    {item.description ? (
                                      <p className="text-xs text-muted-foreground">
                                        {item.description}
                                      </p>
                                    ) : null}
                                  </div>

                                  {currentNum !== null &&
                                  Number.isFinite(currentNum) ? (
                                    <Badge variant="default" className="tabular-nums">
                                      Nilai: {currentNum}
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline">Belum dipilih</Badge>
                                  )}
                                </div>

                                {item.scoringType === "TIERED" ? (
                                  <div className="grid gap-2 sm:grid-cols-3">
                                    {(item.tiers ?? []).map((tier) => (
                                      <div
                                        key={tier.id}
                                        className="space-y-2 rounded-md bg-muted/40 p-2.5"
                                      >
                                        <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                          {tier.label}
                                        </p>
                                        <div className="flex flex-wrap justify-center gap-1.5">
                                          {tier.values.map((val) => {
                                            const selected =
                                              currentNum !== null &&
                                              currentNum === val;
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
                                                  "min-h-11 min-w-11 rounded-md border px-3 text-sm font-semibold tabular-nums transition-colors",
                                                  selected
                                                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                                    : "border-input bg-background hover:bg-accent"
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
                                      aria-label={`Slider ${item.label}`}
                                      className="h-2 flex-1 cursor-pointer accent-primary"
                                      value={
                                        currentNum !== null &&
                                        Number.isFinite(currentNum)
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
                                    />
                                    <div className="flex items-center gap-2 sm:shrink-0">
                                      <Input
                                        type="number"
                                        step="0.01"
                                        min={item.minScore ?? 0}
                                        max={item.maxScore ?? 100}
                                        className="w-24 text-right tabular-nums"
                                        value={currentRaw}
                                        onChange={(e) =>
                                          setScoreInputs((prev) => ({
                                            ...prev,
                                            [item.id]: e.target.value,
                                          }))
                                        }
                                        disabled={isPending}
                                        required
                                      />
                                      <span className="text-xs text-muted-foreground">
                                        {item.minScore ?? 0}–
                                        {item.maxScore ?? 100}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    ))}

                    <div className="space-y-1.5 border-t pt-4">
                      <Label htmlFor="judge-notes">Catatan Juri (opsional)</Label>
                      <Textarea
                        id="judge-notes"
                        rows={2}
                        placeholder="Komentar atau evaluasi untuk peserta"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        disabled={isPending}
                      />
                    </div>

                    {message ? (
                      <p
                        role={message.type === "error" ? "alert" : "status"}
                        className={
                          message.type === "error"
                            ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                            : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400"
                        }
                      >
                        {message.text}
                      </p>
                    ) : null}
                  </CardContent>

                  <CardFooter className="flex justify-end border-t pt-4">
                    <Button
                      type="submit"
                      disabled={isPending}
                      className="min-h-10 gap-1.5"
                    >
                      <Save className="size-4" />
                      {isPending
                        ? "Menyimpan..."
                        : selectedParticipant.existingScore
                          ? "Perbarui Nilai"
                          : "Simpan Nilai"}
                    </Button>
                  </CardFooter>
                </form>
              )
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}
