import {
  calculateCategoryRubricScore,
  type CategoryRubricConfig,
} from "@/modules/rubric";
import {
  aggregateLeaderboard,
  type AggregatedLeaderboardRow,
  type JudgeScoreDetail,
  type LeaderboardParticipantInput,
} from "./aggregate";

export interface CriteriaScoreRowInput {
  participantId: string;
  judgeName: string;
  scoreData: unknown;
  totalScore: number | string | { toString(): string };
  createdAt: Date | string;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function extractItemScores(scoreData: unknown): Record<string, number> {
  if (!scoreData || typeof scoreData !== "object") return {};
  const raw = (scoreData as Record<string, unknown>).scores;
  if (!raw || typeof raw !== "object") return {};

  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const num = Number(v);
    if (Number.isFinite(num)) {
      out[k] = roundToTwo(num);
    }
  }
  return out;
}

/**
 * Aggregates leaderboard scores per Sub-Criterion:
 * each sub-criterion is averaged ONLY across judges who actually scored it,
 * then the final weighted total is computed from those sub-criterion averages.
 * Prevents dividing a judge's partial section score by the total judge count.
 */
export function aggregateLeaderboardByCriteria(
  participants: readonly LeaderboardParticipantInput[],
  scores: readonly CriteriaScoreRowInput[],
  rubricConfig: CategoryRubricConfig | null | undefined
): AggregatedLeaderboardRow[] {
  const flatItems = rubricConfig
    ? rubricConfig.sections.flatMap((sec) => sec.items)
    : [];

  if (!rubricConfig || flatItems.length === 0) {
    return aggregateLeaderboard(participants, scores);
  }

  // Keep latest row per (participantId, judgeKey)
  const latestByParticipantJudge = new Map<
    string,
    Map<
      string,
      {
        judgeName: string;
        itemScores: Record<string, number>;
        totalScore: number;
        scoredAt: string;
      }
    >
  >();

  for (const row of scores) {
    const judgeKey = row.judgeName.trim().toLowerCase();
    const numericTotal = Number(row.totalScore);
    if (!judgeKey || !Number.isFinite(numericTotal)) continue;

    const d =
      row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt);
    const scoredAt = Number.isNaN(d.getTime())
      ? new Date(0).toISOString()
      : d.toISOString();

    let judgeMap = latestByParticipantJudge.get(row.participantId);
    if (!judgeMap) {
      judgeMap = new Map();
      latestByParticipantJudge.set(row.participantId, judgeMap);
    }

    const existing = judgeMap.get(judgeKey);
    if (!existing || scoredAt >= existing.scoredAt) {
      judgeMap.set(judgeKey, {
        judgeName: row.judgeName.trim(),
        itemScores: extractItemScores(row.scoreData),
        totalScore: roundToTwo(numericTotal),
        scoredAt,
      });
    }
  }

  const rows: Omit<AggregatedLeaderboardRow, "rank">[] = participants.map(
    (participant) => {
      const judgeMap = latestByParticipantJudge.get(participant.id);
      const entries = judgeMap
        ? Array.from(judgeMap.values()).sort((a, b) =>
            a.judgeName.localeCompare(b.judgeName, "id")
          )
        : [];

      const judgeScores: JudgeScoreDetail[] = entries.map((e) => ({
        judgeName: e.judgeName,
        totalScore: e.totalScore,
        scoredAt: e.scoredAt,
      }));

      if (entries.length === 0) {
        return {
          participantId: participant.id,
          participantName: participant.name,
          participantCode: participant.code,
          averageScore: null,
          judgeCount: 0,
          judgeScores: [],
        };
      }

      // Aggregate each Sub-Criterion strictly across judges who scored that item,
      // respecting section-level judgeAggregation ("SUM" vs "AVG")
      const aggregatedItemScores: Record<string, number> = {};
      let anyItemScored = false;

      for (const sec of rubricConfig.sections) {
        const useSum = sec.judgeAggregation === "SUM";
        for (const item of sec.items) {
          let sum = 0;
          let count = 0;
          for (const entry of entries) {
            const val = entry.itemScores[item.id];
            if (val !== undefined && Number.isFinite(val)) {
              sum += val;
              count += 1;
            }
          }
          if (count > 0) {
            aggregatedItemScores[item.id] = useSum ? sum : sum / count;
            anyItemScored = true;
          }
        }
      }

      const finalScore = anyItemScored
        ? calculateCategoryRubricScore(rubricConfig, aggregatedItemScores)
        : roundToTwo(
            entries.reduce((acc, e) => acc + e.totalScore, 0) / entries.length
          );

      return {
        participantId: participant.id,
        participantName: participant.name,
        participantCode: participant.code,
        averageScore: finalScore,
        judgeCount: entries.length,
        judgeScores,
      };
    }
  );

  rows.sort((a, b) => {
    if (a.averageScore === null && b.averageScore !== null) return 1;
    if (a.averageScore !== null && b.averageScore === null) return -1;
    if (
      a.averageScore !== null &&
      b.averageScore !== null &&
      b.averageScore !== a.averageScore
    ) {
      return b.averageScore - a.averageScore;
    }
    if (b.judgeCount !== a.judgeCount) {
      return b.judgeCount - a.judgeCount;
    }
    return a.participantName.localeCompare(b.participantName, "id");
  });

  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}
