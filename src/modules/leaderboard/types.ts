export interface LeaderboardModuleConfig {
  refreshIntervalSeconds: number;
  maxVisibleEntries: number;
  showJudgeCount: boolean;
  showParticipantCode: boolean;
  isPublic?: boolean;
  publishAt?: string | null;
}

export interface LeaderboardEntry {
  participantId: string;
  participantName: string;
  participantCode: string;
  totalScore: number;
  judgeCount: number;
  rank?: number;
}
