export interface JudgeScoreDetail {
  judgeName: string;
  totalScore: number;
  scoredAt: string;
}

export interface AggregatedLeaderboardRow {
  rank: number;
  participantId: string;
  participantName: string;
  participantCode: string;
  averageScore: number | null;
  judgeCount: number;
  judgeScores: JudgeScoreDetail[];
}

export interface LeaderboardParticipantInput {
  id: string;
  name: string;
  code: string;
}

export interface LeaderboardScoreInput {
  participantId: string;
  judgeName: string;
  totalScore: number | string | { toString(): string };
  createdAt: Date | string;
}

export function aggregateLeaderboard(
  participants: readonly LeaderboardParticipantInput[],
  scores: readonly LeaderboardScoreInput[]
): AggregatedLeaderboardRow[] {
  // Per participant, keep only the latest score per judge (case-insensitive trimmed name).
  const byParticipant = new Map<string, Map<string, JudgeScoreDetail>>();

  for (const score of scores) {
    const judgeKey = score.judgeName.trim().toLowerCase();
    const numericScore = Number(score.totalScore);
    if (!judgeKey || !Number.isFinite(numericScore)) continue;

    const scoredAtDate =
      score.createdAt instanceof Date
        ? score.createdAt
        : new Date(score.createdAt);
    const scoredAt = Number.isNaN(scoredAtDate.getTime())
      ? new Date(0).toISOString()
      : scoredAtDate.toISOString();

    let judgeMap = byParticipant.get(score.participantId);
    if (!judgeMap) {
      judgeMap = new Map<string, JudgeScoreDetail>();
      byParticipant.set(score.participantId, judgeMap);
    }

    const existing = judgeMap.get(judgeKey);
    if (!existing || scoredAt >= existing.scoredAt) {
      judgeMap.set(judgeKey, {
        judgeName: score.judgeName.trim(),
        totalScore: Math.round(numericScore * 100) / 100,
        scoredAt,
      });
    }
  }

  const rows: Omit<AggregatedLeaderboardRow, "rank">[] = participants.map(
    (participant) => {
      const judgeMap = byParticipant.get(participant.id);
      const judgeScores = judgeMap
        ? Array.from(judgeMap.values()).sort((a, b) =>
            a.judgeName.localeCompare(b.judgeName, "id")
          )
        : [];

      const judgeCount = judgeScores.length;
      const averageScore =
        judgeCount > 0
          ? Math.round(
              (judgeScores.reduce((sum, item) => sum + item.totalScore, 0) /
                judgeCount) *
                100
            ) / 100
          : null;

      return {
        participantId: participant.id,
        participantName: participant.name,
        participantCode: participant.code,
        averageScore,
        judgeCount,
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

  return rows.map((row, index) => ({
    ...row,
    rank: index + 1,
  }));
}
