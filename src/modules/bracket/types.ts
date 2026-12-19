export type MatchStatus = "PENDING" | "LIVE" | "FINISHED";

export type BracketSeedMode = "SEEDED" | "RANDOM" | "CUSTOM";

export interface BracketModuleConfig {
  defaultSeedMode: BracketSeedMode;
}

export interface GeneratedMatchNode {
  tempId: string;
  round: number;
  matchOrder: number;
  participantAId: string | null;
  participantBId: string | null;
  winnerId: string | null;
  nextTempId: string | null;
  nextSlot: "A" | "B" | null;
  status: MatchStatus;
}

export interface BracketParticipantLite {
  id: string;
  name: string;
  code: string;
}

export interface BracketMatchView {
  id: string;
  round: number;
  matchOrder: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  nextMatchId: string | null;
  nextSlot: string | null;
  status: string;
  updatedBy: string | null;
  updatedAt: string;
}
