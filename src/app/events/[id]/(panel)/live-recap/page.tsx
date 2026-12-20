import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity } from "lucide-react";
import {
  PanitiaLiveRecap,
  type LiveRecapAwardCard,
  type LiveRecapJudgeDetail,
  type LiveRecapParticipantRow,
  type LiveRecapPenaltyDetail,
} from "@/components/panitia-live-recap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { compareParticipantCode } from "@/core/participants";
import { prisma } from "@/lib/prisma";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import { calculateCategoryRubricScore } from "@/modules/rubric";
import { applyPenaltyToScore } from "@/modules/rubric/penalty";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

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

export default async function PanitiaLiveRecapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const user = await requireUser(`/events/${id}/live-recap`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      title: true,
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          format: true,
          _count: { select: { participants: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  if (!activeCategory) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="size-5 text-[#2B468B]" />
            <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
              Monitor Nilai Live &amp; Prediksi Juara
            </h1>
            <Badge
              variant="outline"
              className="border-emerald-500/40 bg-emerald-50 text-emerald-700"
            >
              Khusus Panitia
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Pantau langsung nilai masuk dari juri, sum per kriteria, penalti,
            dan prediksi juara sementara.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Belum ada Jenjang / Divisi</CardTitle>
            <CardDescription>
              Tambahkan jenjang terlebih dahulu untuk memantau nilai peserta.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Tambah Jenjang Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isBracketCategory = activeCategory.format === "BRACKET";
  const rubricConfig =
    event.modules[0]?.config !== undefined
      ? getCategoryRubricConfig(event.modules[0].config, activeCategory.id)
      : null;

  const [participants, scores, penaltyLogs, awardRules, matches] =
    await Promise.all([
      prisma.participant.findMany({
        where: { eventId: event.id, categoryId: activeCategory.id },
        select: { id: true, name: true, code: true },
      }),
      isBracketCategory
        ? Promise.resolve([])
        : prisma.score.findMany({
            where: {
              eventId: event.id,
              moduleSlug: "rubric",
              participant: { categoryId: activeCategory.id },
            },
            select: {
              participantId: true,
              judgeName: true,
              scoreData: true,
              totalScore: true,
              createdAt: true,
            },
          }),
      isBracketCategory
        ? Promise.resolve([])
        : prisma.penaltyLog.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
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
      isBracketCategory
        ? Promise.resolve([])
        : prisma.awardRule.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          }),
      isBracketCategory
        ? prisma.match.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
          })
        : Promise.resolve([]),
    ]);

  const sortedParticipants = [...participants].sort((a, b) =>
    compareParticipantCode(a.code, b.code)
  );

  // Deduplicate latest score row per (participantId, judgeKey)
  const uniqueJudgeNames = new Set<string>();
  const latestByParticipantJudge = new Map<
    string,
    Map<
      string,
      {
        judgeName: string;
        scores: Record<string, number>;
        notes: string;
        totalScore: number;
        createdAt: Date;
      }
    >
  >();

  for (const row of scores) {
    const key = row.judgeName.trim().toLowerCase();
    if (!key) continue;
    uniqueJudgeNames.add(key);

    let judgeMap = latestByParticipantJudge.get(row.participantId);
    if (!judgeMap) {
      judgeMap = new Map();
      latestByParticipantJudge.set(row.participantId, judgeMap);
    }

    const existing = judgeMap.get(key);
    if (!existing || row.createdAt >= existing.createdAt) {
      const parsed = extractScorePayload(row.scoreData);
      judgeMap.set(key, {
        judgeName: row.judgeName.trim(),
        scores: parsed.scores,
        notes: parsed.notes,
        totalScore: Number(row.totalScore),
        createdAt: row.createdAt,
      });
    }
  }

  // Group penalties by participant
  const penaltiesByParticipant = new Map<string, LiveRecapPenaltyDetail[]>();
  const penaltySumByParticipant = new Map<string, number>();
  for (const log of penaltyLogs) {
    const list = penaltiesByParticipant.get(log.participantId) ?? [];
    list.push({
      id: log.id,
      label: log.label,
      qty: log.qty,
      totalDeduction: log.totalDeduction,
      note: log.note,
      recordedBy: log.recordedBy,
    });
    penaltiesByParticipant.set(log.participantId, list);
    penaltySumByParticipant.set(
      log.participantId,
      (penaltySumByParticipant.get(log.participantId) ?? 0) + log.totalDeduction
    );
  }

  // Compute overall leaderboard scores & ranks
  const aggRows = aggregateLeaderboardByCriteria(
    sortedParticipants,
    scores,
    rubricConfig
  );
  const aggById = new Map(aggRows.map((r) => [r.participantId, r]));

  // Compute live Award predictions
  const computedAwards = computeAwardsForCategory({
    rules: awardRules,
    participants: sortedParticipants,
    scores,
    penaltyLogs,
    rubricConfig,
  });

  const predictedAwardsByParticipant = new Map<
    string,
    { titleLabel: string; isTied: boolean }[]
  >();
  for (const award of computedAwards) {
    for (const winner of award.winners) {
      const list = predictedAwardsByParticipant.get(winner.participantId) ?? [];
      list.push({ titleLabel: winner.titleLabel, isTied: winner.isTied });
      predictedAwardsByParticipant.set(winner.participantId, list);
    }
  }

  const sections = rubricConfig?.sections ?? [];

  const tableRows: LiveRecapParticipantRow[] = sortedParticipants.map((p) => {
    const agg = aggById.get(p.id);
    const judgeMap = latestByParticipantJudge.get(p.id);
    const judgeEntries = judgeMap
      ? Array.from(judgeMap.values()).sort((a, b) =>
          a.judgeName.localeCompare(b.judgeName, "id")
        )
      : [];

    const sectionSums: Record<string, { sum: number; judgeCount: number } | null> =
      {};
    if (rubricConfig) {
      for (const sec of sections) {
        const filteredRubric = { ...rubricConfig, sections: [sec] };
        const useAvg = sec.judgeAggregation === "AVG";
        const aggItemScores: Record<string, number> = {};
        const scoringJudges = new Set<string>();

        for (const item of sec.items) {
          let sum = 0;
          let count = 0;
          for (const entry of judgeEntries) {
            const val = entry.scores[item.id];
            if (val !== undefined && Number.isFinite(val)) {
              sum += val;
              count += 1;
              scoringJudges.add(entry.judgeName.toLowerCase());
            }
          }
          if (count > 0) {
            aggItemScores[item.id] = useAvg ? sum / count : sum;
          }
        }

        sectionSums[sec.id] =
          scoringJudges.size > 0
            ? {
                sum: calculateCategoryRubricScore(filteredRubric, aggItemScores),
                judgeCount: scoringJudges.size,
              }
            : null;
      }
    }

    const rawScore = agg?.averageScore ?? null;
    const totalPenalty =
      Math.round((penaltySumByParticipant.get(p.id) ?? 0) * 100) / 100;
    const finalScore =
      rawScore !== null ? applyPenaltyToScore(rawScore, totalPenalty) : null;

    const judgeDetails: LiveRecapJudgeDetail[] = judgeEntries.map((e) => ({
      judgeName: e.judgeName,
      scores: e.scores,
      notes: e.notes,
      totalScore: e.totalScore,
    }));

    return {
      rank: null,
      participantId: p.id,
      code: p.code,
      name: p.name,
      sectionSums,
      rawScore,
      totalPenalty,
      finalScore,
      judgeCount: judgeEntries.length,
      predictedAwards: predictedAwardsByParticipant.get(p.id) ?? [],
      judgeDetails,
      penalties: penaltiesByParticipant.get(p.id) ?? [],
    };
  });

  // Sort by finalScore desc, then rawScore desc, then natural participant code
  tableRows.sort((a, b) => {
    if (a.finalScore === null && b.finalScore !== null) return 1;
    if (a.finalScore !== null && b.finalScore === null) return -1;
    if (
      a.finalScore !== null &&
      b.finalScore !== null &&
      b.finalScore !== a.finalScore
    ) {
      return b.finalScore - a.finalScore;
    }
    return compareParticipantCode(a.code, b.code);
  });

  let currentRank = 1;
  for (const row of tableRows) {
    if (row.finalScore !== null) {
      row.rank = currentRank;
      currentRank += 1;
    }
  }

  const awardCards: LiveRecapAwardCard[] = computedAwards.map((a) => ({
    ruleId: a.ruleId,
    name: a.name,
    sourceLabel: a.sourceLabel,
    rankRangeLabel:
      a.rankStart === a.rankEnd
        ? `Rank ${a.rankStart}`
        : `Rank ${a.rankStart}–${a.rankEnd}`,
    winners: a.winners.map((w) => ({
      rank: w.rank,
      titleLabel: w.titleLabel,
      participantId: w.participantId,
      participantCode: w.participantCode,
      participantName: w.participantName,
      score: w.score,
      isTied: w.isTied,
    })),
  }));

  const bracketPlacements = isBracketCategory
    ? deriveBracketPlacements(matches, sortedParticipants)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="size-5 text-[#2B468B]" />
            <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
              Monitor Nilai Live &amp; Prediksi Juara
            </h1>
            <Badge
              variant="outline"
              className="border-[#2B468B]/30 bg-[#EEF2FA] text-[#2B468B]"
            >
              Khusus Panitia
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Pantau langsung nilai masuk dari juri, sum per kriteria, log penalti,
            dan prediksi juara di tiap bidang secara real-time.
          </p>
        </div>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap gap-2">
        {event.categories.map((cat) => {
          const active = cat.id === activeCategory.id;
          return (
            <Button
              key={cat.id}
              asChild
              size="sm"
              variant={active ? "default" : "outline"}
              className={
                active
                  ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  : "gap-1.5 bg-white"
              }
            >
              <Link
                href={`/events/${event.id}/live-recap?categoryId=${encodeURIComponent(cat.id)}`}
              >
                {cat.name}
                <Badge
                  variant={active ? "secondary" : "outline"}
                  className="text-[10px] tabular-nums"
                >
                  {cat._count.participants}
                </Badge>
              </Link>
            </Button>
          );
        })}
      </div>

      <PanitiaLiveRecap
        categoryName={activeCategory.name}
        weightMode={rubricConfig?.weightMode ?? "MULTIPLIER"}
        isBracketCategory={isBracketCategory}
        sections={sections.map((s) => ({
          id: s.id,
          title: s.title,
          judgeAggregation: s.judgeAggregation === "AVG" ? "AVG" : "SUM",
          items: s.items.map((it) => ({
            id: it.id,
            label: it.label,
            weight: it.weight,
          })),
        }))}
        rows={tableRows}
        awards={awardCards}
        totalUniqueJudges={uniqueJudgeNames.size}
        bracketSummary={
          isBracketCategory && bracketPlacements
            ? {
                totalMatches: matches.length,
                finishedMatches: matches.filter((m) => m.status === "FINISHED")
                  .length,
                champion: bracketPlacements.champion
                  ? {
                      code: bracketPlacements.champion.code,
                      name: bracketPlacements.champion.name,
                    }
                  : null,
                runnerUp: bracketPlacements.runnerUp
                  ? {
                      code: bracketPlacements.runnerUp.code,
                      name: bracketPlacements.runnerUp.name,
                    }
                  : null,
                semifinalists: bracketPlacements.semifinalists.map((s) => ({
                  code: s.code,
                  name: s.name,
                })),
              }
            : null
        }
      />
    </div>
  );
}
