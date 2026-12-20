import type { Metadata } from "next";
import Image from "next/image";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Lock,
  MinusCircle,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { PrintReportButton } from "@/components/print-report-button";
import { RekapProtestBox } from "@/components/rekap-protest-box";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isValidRecapTokenFormat } from "@/core/participants/recap-token";
import { prisma } from "@/lib/prisma";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import { applyPenaltyToScore } from "@/modules/rubric/penalty";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rekapitulasi Nilai Privat",
  description: "Halaman rekapitulasi nilai resmi privat per peserta.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

function formatDateId(date: Date | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
  }).format(date);
}

function formatDateTimeId(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function extractScorePayload(scoreData: unknown): {
  scores: Record<string, number>;
  notes: string;
} {
  if (!scoreData || typeof scoreData !== "object") {
    return { scores: {}, notes: "" };
  }
  const obj = scoreData as Record<string, unknown>;
  const rawScores =
    obj.scores && typeof obj.scores === "object"
      ? (obj.scores as Record<string, unknown>)
      : {};
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawScores)) {
    const num = Number(v);
    if (Number.isFinite(num)) scores[k] = num;
  }
  const notes = typeof obj.notes === "string" ? obj.notes.trim() : "";
  return { scores, notes };
}

function InvalidTokenView() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <Card className="w-full max-w-md border-border/80 bg-white text-center shadow-sm">
        <CardContent className="space-y-4 py-10">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-[#D6000D]">
            <AlertCircle className="size-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#2B2F36]">
              Link Tidak Valid
            </h1>
            <p className="text-sm text-muted-foreground">
              Link rekapitulasi tidak valid atau sudah diperbarui oleh panitia.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Silakan hubungi panitia lomba untuk mendapatkan link terbaru.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default async function PrivateRecapPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = await params;
  const token = rawToken.trim();

  if (!isValidRecapTokenFormat(token)) {
    return <InvalidTokenView />;
  }

  // Strictly lookup ONLY this single participant by capability token
  const participant = await prisma.participant.findUnique({
    where: { recapToken: token },
    select: {
      id: true,
      eventId: true,
      categoryId: true,
      name: true,
      code: true,
      category: {
        select: {
          id: true,
          name: true,
          format: true,
        },
      },
      event: {
        select: {
          id: true,
          title: true,
          eventDate: true,
          isRecapLinkEnabled: true,
          showJudgeNamesInRecap: true,
          showJudgeNotesInRecap: true,
          isProtestEnabled: true,
          protestDeadlineAt: true,
          user: { select: { organizationName: true } },
          modules: {
            where: { module: { slug: "rubric" } },
            take: 1,
            select: { config: true },
          },
        },
      },
    },
  });

  if (!participant) {
    return <InvalidTokenView />;
  }

  const { event, category } = participant;

  // Check global event recap switch
  if (!event.isRecapLinkEnabled) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
        <Card className="w-full max-w-md border-border/80 bg-white text-center shadow-sm">
          <CardContent className="space-y-4 py-10">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Lock className="size-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#2B2F36]">
                Rekapitulasi Belum Dibuka
              </h1>
              <p className="text-sm text-muted-foreground">
                Rekapitulasi nilai untuk <strong>{event.title}</strong> saat ini
                belum dibuka oleh panitia.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Silakan coba kembali beberapa saat lagi atau hubungi panitia
              acara.
            </p>
          </CardContent>
        </Card>
      </main>
    );
  }

  const isBracketCategory = category.format === "BRACKET";
  const rubricConfig =
    event.modules[0]?.config !== undefined
      ? getCategoryRubricConfig(event.modules[0].config, category.id)
      : null;

  // Server-only computation for rank & awards (never leaked as a participant list)
  const [
    catParticipants,
    catScores,
    catPenaltyLogs,
    catAwardRules,
    catMatches,
    myProtests,
  ] = await Promise.all([
    prisma.participant.findMany({
      where: { eventId: event.id, categoryId: category.id },
      select: { id: true, name: true, code: true },
    }),
    prisma.score.findMany({
      where: {
        eventId: event.id,
        moduleSlug: "rubric",
        participant: { categoryId: category.id },
      },
      select: {
        participantId: true,
        judgeName: true,
        scoreData: true,
        totalScore: true,
        createdAt: true,
      },
    }),
    prisma.penaltyLog.findMany({
      where: { eventId: event.id, categoryId: category.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        participantId: true,
        label: true,
        pointsPerUnit: true,
        qty: true,
        totalDeduction: true,
        note: true,
        recordedBy: true,
        createdAt: true,
      },
    }),
    prisma.awardRule.findMany({
      where: { eventId: event.id, categoryId: category.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    isBracketCategory
      ? prisma.match.findMany({
          where: { eventId: event.id, categoryId: category.id },
          orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
        })
      : Promise.resolve([]),
    event.isProtestEnabled
      ? prisma.protestTicket.findMany({
          where: {
            eventId: event.id,
            participantId: participant.id,
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            category: true,
            message: true,
            evidenceUrl: true,
            status: true,
            officialResponse: true,
            createdAt: true,
            resolvedAt: true,
          },
        })
      : Promise.resolve([]),
  ]);

  // Extract ONLY this participant's scores (deduplicated latest per judge)
  const latestByJudge = new Map<
    string,
    {
      judgeName: string;
      scores: Record<string, number>;
      notes: string;
      totalScore: number;
      createdAt: Date;
    }
  >();
  for (const row of catScores) {
    if (row.participantId !== participant.id) continue;
    const key = row.judgeName.trim().toLowerCase();
    if (!key) continue;
    const existing = latestByJudge.get(key);
    if (!existing || row.createdAt >= existing.createdAt) {
      const parsed = extractScorePayload(row.scoreData);
      latestByJudge.set(key, {
        judgeName: row.judgeName.trim(),
        scores: parsed.scores,
        notes: parsed.notes,
        totalScore: Number(row.totalScore),
        createdAt: row.createdAt,
      });
    }
  }
  const myJudgeEntries = Array.from(latestByJudge.values()).sort((a, b) =>
    a.judgeName.localeCompare(b.judgeName, "id")
  );

  // Extract ONLY this participant's penalty logs
  const myPenalties = catPenaltyLogs.filter(
    (l) => l.participantId === participant.id
  );
  const myTotalPenalty =
    Math.round(
      myPenalties.reduce((sum, l) => sum + l.totalDeduction, 0) * 100
    ) / 100;

  // Compute rank within category (only rank number & total count leave the server)
  const aggregatedRows = aggregateLeaderboardByCriteria(
    catParticipants,
    catScores,
    rubricConfig
  );
  const totalDeductById = new Map<string, number>();
  for (const log of catPenaltyLogs) {
    totalDeductById.set(
      log.participantId,
      (totalDeductById.get(log.participantId) ?? 0) + log.totalDeduction
    );
  }
  const rankedRows = aggregatedRows
    .map((r) => ({
      participantId: r.participantId,
      rawScore: r.averageScore,
      finalScore:
        r.averageScore !== null
          ? applyPenaltyToScore(
              r.averageScore,
              totalDeductById.get(r.participantId) ?? 0
            )
          : null,
    }))
    .sort((a, b) => {
      if (a.finalScore === null && b.finalScore !== null) return 1;
      if (a.finalScore !== null && b.finalScore === null) return -1;
      if (
        a.finalScore !== null &&
        b.finalScore !== null &&
        b.finalScore !== a.finalScore
      ) {
        return b.finalScore - a.finalScore;
      }
      return 0;
    });

  const myRankIdx = rankedRows.findIndex(
    (r) => r.participantId === participant.id
  );
  const myRow = myRankIdx >= 0 ? rankedRows[myRankIdx] : null;
  const myRank =
    myRow && myRow.finalScore !== null ? myRankIdx + 1 : null;
  const myRawScore = myRow?.rawScore ?? null;
  const myFinalScore = myRow?.finalScore ?? null;

  // Compute awards earned ONLY by this participant
  const awardTitles: string[] = [];
  if (isBracketCategory) {
    const placements = deriveBracketPlacements(catMatches, catParticipants);
    if (placements.champion?.id === participant.id) {
      awardTitles.push("Juara 1");
    }
    if (placements.runnerUp?.id === participant.id) {
      awardTitles.push("Juara 2");
    }
    if (placements.semifinalists.some((s) => s.id === participant.id)) {
      awardTitles.push("Juara 3 Bersama / Semifinalis");
    }
  } else if (catAwardRules.length > 0) {
    const computed = computeAwardsForCategory({
      rules: catAwardRules,
      participants: catParticipants,
      scores: catScores,
      penaltyLogs: catPenaltyLogs,
      rubricConfig,
    });
    for (const award of computed) {
      for (const winner of award.winners) {
        if (winner.participantId === participant.id) {
          awardTitles.push(winner.titleLabel);
        }
      }
    }
  }

  const getDisplayJudgeLabel = (idx: number, actualName: string) =>
    event.showJudgeNamesInRecap ? actualName : `Juri ${idx + 1}`;

  const sections = rubricConfig?.sections ?? [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-14">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm 14mm; }
          .no-print { display: none !important; }
          body { background: #ffffff !important; }
          .recap-shell { box-shadow: none !important; border: none !important; padding: 0 !important; }
        }
      `}</style>

      {/* Top minimal header (hidden on print) */}
      <header className="no-print sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Image
              src="/brand/icon-favicon.png"
              alt="PointKu"
              width={28}
              height={28}
              className="size-7 rounded-md object-contain"
            />
            <div>
              <p className="text-sm font-bold leading-none text-[#2B468B]">
                PointKu
              </p>
              <p className="text-[11px] text-muted-foreground">
                Rekapitulasi Nilai Resmi
              </p>
            </div>
          </div>

          <PrintReportButton label="Cetak / Simpan PDF" />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Participant Header Card */}
        <Card className="recap-shell overflow-hidden border-border/80 bg-white shadow-xs">
          <div className="bg-[#2B468B] px-5 py-5 text-white sm:px-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 text-xs font-medium text-white/80">
                  <ShieldCheck className="size-3.5" />
                  {event.user?.organizationName ?? "Panitia Penyelenggara"}
                </p>
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  {event.title}
                </h1>
                <p className="flex items-center gap-1.5 text-xs text-white/80">
                  <Calendar className="size-3.5" />
                  {formatDateId(event.eventDate)}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge className="bg-white/15 font-mono text-xs font-semibold text-white hover:bg-white/20">
                  No. Urut {participant.code}
                </Badge>
                <Badge className="bg-white text-xs font-semibold text-[#2B468B] hover:bg-white">
                  {category.name}
                </Badge>
              </div>
            </div>
          </div>

          <CardContent className="space-y-5 pt-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Nama Peserta / Sekolah
                </p>
                <p className="text-2xl font-bold text-[#2B2F36]">
                  {participant.name}
                </p>
                {awardTitles.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {awardTitles.map((title) => (
                      <Badge
                        key={title}
                        className="gap-1 bg-amber-500 text-white hover:bg-amber-500"
                      >
                        <Trophy className="size-3" />
                        {title}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>

              {myRank !== null ? (
                <div className="shrink-0 rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA] px-5 py-3 text-left sm:text-center">
                  <p className="text-[11px] font-medium text-[#2B468B]">
                    Peringkat {category.name}
                  </p>
                  <p className="text-3xl font-extrabold tabular-nums text-[#2B468B]">
                    #{myRank}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Score Summary Boxes (for Rubric categories) */}
            {!isBracketCategory ? (
              <div className="grid gap-3 border-t pt-5 sm:grid-cols-3">
                <div className="rounded-xl border bg-[#F8FAFC] p-4">
                  <p className="text-xs font-medium text-muted-foreground">
                    Total Nilai Mentah
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B2F36]">
                    {myRawScore !== null ? myRawScore.toFixed(2) : "—"}
                  </p>
                </div>

                <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
                  <p className="text-xs font-medium text-[#D6000D]">
                    Total Penalti
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-[#D6000D]">
                    {myTotalPenalty > 0 ? `−${myTotalPenalty.toFixed(2)}` : "0.00"}
                  </p>
                </div>

                <div className="rounded-xl border border-[#2B468B]/30 bg-[#EEF2FA] p-4">
                  <p className="text-xs font-semibold text-[#2B468B]">
                    Nilai Akhir
                  </p>
                  <p className="mt-1 text-3xl font-extrabold tabular-nums text-[#2B468B]">
                    {myFinalScore !== null ? myFinalScore.toFixed(2) : "—"}
                  </p>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Detailed Scores per Judge & Criteria */}
        {!isBracketCategory ? (
          <Card className="bg-white shadow-xs">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-base text-[#2B2F36]">
                Rincian Nilai per Juri &amp; Kriteria
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-4">
              {myJudgeEntries.length === 0 ? (
                <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                  Belum ada nilai juri yang masuk untuk peserta ini.
                </p>
              ) : (
                <>
                  {sections.length > 0 ? (
                    <div className="space-y-4">
                      {sections.map((section) => {
                        // Only include judges who actually scored at least 1 item in this section
                        const sectionJudges = myJudgeEntries
                          .map((entry, idx) => ({ entry, originalIdx: idx }))
                          .filter(({ entry }) =>
                            section.items.some(
                              (item) =>
                                entry.scores[item.id] !== undefined &&
                                Number.isFinite(entry.scores[item.id])
                            )
                          );

                        const secTotalByJudge = sectionJudges.map(
                          ({ entry }) => {
                            let sum = 0;
                            let any = false;
                            for (const item of section.items) {
                              const v = entry.scores[item.id];
                              if (v !== undefined && Number.isFinite(v)) {
                                sum +=
                                  v *
                                  (rubricConfig?.weightMode === "MULTIPLIER"
                                    ? item.weight
                                    : 1);
                                any = true;
                              }
                            }
                            return any ? sum : null;
                          }
                        );
                        const validSubtotals = secTotalByJudge.filter(
                          (v): v is number => v !== null
                        );
                        const secAvg =
                          validSubtotals.length > 0
                            ? validSubtotals.reduce((a, b) => a + b, 0) /
                              validSubtotals.length
                            : null;

                        return (
                          <div
                            key={`sec-box-${section.id}`}
                            className="overflow-hidden rounded-lg border"
                          >
                            <div className="border-b bg-[#EEF2FA]/60 px-3.5 py-2">
                              <p className="text-xs font-bold uppercase tracking-wider text-[#2B468B]">
                                {section.title}
                              </p>
                            </div>

                            {sectionJudges.length === 0 ? (
                              <p className="px-3.5 py-4 text-xs text-muted-foreground">
                                Belum ada nilai juri pada kriteria ini.
                              </p>
                            ) : (
                              <div className="overflow-x-auto">
                                <Table>
                                  <TableHeader>
                                    <TableRow className="bg-[#F8FAFC]">
                                      <TableHead>Sub-Kriteria</TableHead>
                                      {sectionJudges.map(
                                        ({ entry, originalIdx }) => (
                                          <TableHead
                                            key={entry.judgeName}
                                            className="text-right"
                                          >
                                            {getDisplayJudgeLabel(
                                              originalIdx,
                                              entry.judgeName
                                            )}
                                          </TableHead>
                                        )
                                      )}
                                      <TableHead className="text-right font-semibold">
                                        Rata-rata
                                      </TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {section.items.map((item) => {
                                      const vals = sectionJudges
                                        .map(({ entry }) => entry.scores[item.id])
                                        .filter(
                                          (v): v is number =>
                                            v !== undefined &&
                                            Number.isFinite(v)
                                        );
                                      const avg =
                                        vals.length > 0
                                          ? vals.reduce((a, b) => a + b, 0) /
                                            vals.length
                                          : null;

                                      return (
                                        <TableRow key={item.id}>
                                          <TableCell className="text-sm">
                                            <span>{item.label}</span>
                                            <span className="ml-1.5 text-xs text-muted-foreground">
                                              (
                                              {rubricConfig?.weightMode ===
                                              "PERCENTAGE"
                                                ? `${item.weight}%`
                                                : `×${item.weight}`}
                                              )
                                            </span>
                                          </TableCell>
                                          {sectionJudges.map(({ entry }) => {
                                            const v = entry.scores[item.id];
                                            return (
                                              <TableCell
                                                key={`${item.id}-${entry.judgeName}`}
                                                className="text-right font-mono text-sm tabular-nums"
                                              >
                                                {v !== undefined ? v : "—"}
                                              </TableCell>
                                            );
                                          })}
                                          <TableCell className="text-right font-mono text-sm font-semibold tabular-nums">
                                            {avg !== null ? avg.toFixed(2) : "—"}
                                          </TableCell>
                                        </TableRow>
                                      );
                                    })}
                                    <TableRow className="bg-[#F8FAFC] font-medium">
                                      <TableCell className="text-xs text-muted-foreground">
                                        Subtotal {section.title}
                                      </TableCell>
                                      {secTotalByJudge.map((sub, idx) => (
                                        <TableCell
                                          key={`sub-${section.id}-${idx}`}
                                          className="text-right font-mono text-xs tabular-nums text-[#2B2F36]"
                                        >
                                          {sub !== null ? sub.toFixed(2) : "—"}
                                        </TableCell>
                                      ))}
                                      <TableCell className="text-right font-mono text-xs font-bold tabular-nums text-[#2B468B]">
                                        {secAvg !== null
                                          ? secAvg.toFixed(2)
                                          : "—"}
                                      </TableCell>
                                    </TableRow>
                                  </TableBody>
                                </Table>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-[#F8FAFC]">
                            <TableHead>Kriteria</TableHead>
                            {myJudgeEntries.map((entry, idx) => (
                              <TableHead
                                key={entry.judgeName}
                                className="text-right"
                              >
                                {getDisplayJudgeLabel(idx, entry.judgeName)}
                              </TableHead>
                            ))}
                            <TableHead className="text-right font-semibold">
                              Rata-rata
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          <TableRow>
                            <TableCell className="font-medium">
                              Total Skor Juri
                            </TableCell>
                            {myJudgeEntries.map((entry) => (
                              <TableCell
                                key={entry.judgeName}
                                className="text-right font-mono tabular-nums"
                              >
                                {entry.totalScore.toFixed(2)}
                              </TableCell>
                            ))}
                            <TableCell className="text-right font-mono font-bold tabular-nums">
                              {myRawScore !== null
                                ? myRawScore.toFixed(2)
                                : "—"}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  {/* Judge Evaluation Notes */}
                  {event.showJudgeNotesInRecap ? (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Catatan Evaluasi Juri
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {myJudgeEntries.map((entry, idx) => (
                          <div
                            key={`note-${entry.judgeName}`}
                            className="rounded-lg border bg-[#F8FAFC] p-3 text-sm"
                          >
                            <p className="text-xs font-semibold text-[#2B468B]">
                              {getDisplayJudgeLabel(idx, entry.judgeName)}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#2B2F36]">
                              {entry.notes ? entry.notes : "Tidak ada catatan."}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>
        ) : null}

        {/* Penalty Log Section */}
        <Card className="bg-white shadow-xs">
          <CardHeader className="border-b py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base text-[#2B2F36]">
                <MinusCircle className="size-4 text-[#D6000D]" />
                Rincian Log Penalti
              </CardTitle>
              {myPenalties.length === 0 ? (
                <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                  <CheckCircle2 className="size-3.5" />
                  Bersih / Tidak Ada Penalti
                </Badge>
              ) : (
                <Badge className="bg-[#D6000D] text-white tabular-nums hover:bg-[#D6000D]">
                  Total: −{myTotalPenalty.toFixed(2)}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {myPenalties.length === 0 ? (
              <p className="rounded-lg border border-dashed border-emerald-200 bg-emerald-50/40 py-6 text-center text-sm text-emerald-700">
                Tidak ada pengurangan nilai / pelanggaran tercatat untuk peserta
                ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myPenalties.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-red-100 bg-red-50/40 p-3 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[#2B2F36]">
                        {log.label}{" "}
                        <span className="font-normal text-muted-foreground">
                          (×{log.qty})
                        </span>
                      </p>
                      {log.note ? (
                        <p className="text-xs italic text-muted-foreground">
                          “{log.note}”
                        </p>
                      ) : null}
                      <p className="text-[11px] text-muted-foreground">
                        {formatDateTimeId(log.createdAt)} &middot; Petugas:{" "}
                        {event.showJudgeNamesInRecap
                          ? log.recordedBy
                          : "Panitia / Pengawas"}
                      </p>
                    </div>
                    <Badge className="self-start bg-[#D6000D] text-white tabular-nums hover:bg-[#D6000D]">
                      −{log.totalDeduction.toFixed(2)}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {event.isProtestEnabled ? (
          <RekapProtestBox
            recapToken={token}
            deadlineIso={
              event.protestDeadlineAt
                ? event.protestDeadlineAt.toISOString()
                : null
            }
            initialProtests={myProtests.map((p) => ({
              id: p.id,
              category: p.category,
              message: p.message,
              evidenceUrl: p.evidenceUrl,
              status: p.status,
              officialResponse: p.officialResponse,
              createdAt: p.createdAt.toISOString(),
              resolvedAt: p.resolvedAt ? p.resolvedAt.toISOString() : null,
            }))}
          />
        ) : null}

        <p className="text-center text-xs text-muted-foreground">
          Dokumen ini dihasilkan otomatis oleh <strong>PointKu</strong>. Hanya
          pemilik link privat ini yang dapat mengakses rincian nilai ini.
        </p>
      </main>
    </div>
  );
}
