import { DEFAULT_LEADERBOARD_CONFIG } from "./index";

export interface LeaderboardVisibility {
  isPublic: boolean;
  publishAt: string | null;
}

export type LeaderboardPublicState =
  | { open: true; reason: "OPEN"; publishAt: string | null }
  | { open: false; reason: "CLOSED"; publishAt: null }
  | { open: false; reason: "SCHEDULED"; publishAt: string };

export function parseLeaderboardVisibility(raw: unknown): LeaderboardVisibility {
  if (!raw || typeof raw !== "object") {
    return { isPublic: true, publishAt: null };
  }

  const record = raw as Record<string, unknown>;
  const isPublic =
    typeof record.isPublic === "boolean" ? record.isPublic : true;

  let publishAt: string | null = null;
  if (typeof record.publishAt === "string" && record.publishAt.trim()) {
    const parsed = new Date(record.publishAt.trim());
    if (!Number.isNaN(parsed.getTime())) {
      publishAt = parsed.toISOString();
    }
  }

  return { isPublic, publishAt };
}

export function getLeaderboardPublicState(
  raw: unknown,
  now: Date = new Date()
): LeaderboardPublicState {
  const { isPublic, publishAt } = parseLeaderboardVisibility(raw);
  if (!isPublic) {
    return { open: false, reason: "CLOSED", publishAt: null };
  }

  if (publishAt) {
    const openAt = new Date(publishAt);
    if (openAt.getTime() > now.getTime()) {
      return { open: false, reason: "SCHEDULED", publishAt };
    }
  }

  return { open: true, reason: "OPEN", publishAt };
}

export function buildLeaderboardConfig(
  existingRaw: unknown,
  visibility: LeaderboardVisibility
) {
  const base =
    existingRaw && typeof existingRaw === "object"
      ? (existingRaw as Record<string, unknown>)
      : {};

  return {
    ...DEFAULT_LEADERBOARD_CONFIG,
    ...base,
    isPublic: visibility.isPublic,
    publishAt: visibility.isPublic ? visibility.publishAt : null,
  };
}
