import type { PointkuModuleDefinition } from "@/core/types/module";
import type { LeaderboardEntry, LeaderboardModuleConfig } from "./types";

export type { LeaderboardEntry, LeaderboardModuleConfig } from "./types";

export const DEFAULT_LEADERBOARD_CONFIG: LeaderboardModuleConfig = {
  refreshIntervalSeconds: 5,
  maxVisibleEntries: 50,
  showJudgeCount: true,
  showParticipantCode: true,
  isPublic: true,
  publishAt: null,
};

export const leaderboardModule: PointkuModuleDefinition<LeaderboardModuleConfig> = {
  slug: "leaderboard",
  name: "Live Leaderboard",
  description:
    "Modul papan peringkat langsung (real-time) yang merangkum dan mengurutkan skor peserta secara otomatis.",
  defaultPrice: 5000,
  category: "display",
  defaultConfig: DEFAULT_LEADERBOARD_CONFIG,
};

export function sortLeaderboardEntries(
  entries: readonly LeaderboardEntry[]
): LeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    return a.participantName.localeCompare(b.participantName, "id");
  });

  return sorted.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }));
}
