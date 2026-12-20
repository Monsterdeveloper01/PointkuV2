export const ALLOWED_RETENTION_MONTHS = [2, 3, 4, 5] as const;
export type RetentionMonths = (typeof ALLOWED_RETENTION_MONTHS)[number];
export const DEFAULT_RETENTION_MONTHS: RetentionMonths = 3;

export function normalizeRetentionMonths(raw: unknown): RetentionMonths {
  const num = Number(raw);
  if (num === 2 || num === 3 || num === 4 || num === 5) return num;
  return DEFAULT_RETENTION_MONTHS;
}

/**
 * Computes the scheduled auto-purge timestamp based on eventEndDate (or eventDate, or createdAt).
 * Clamped safely to 2–5 months after the event ends.
 */
export function computeDataPurgeAt(
  baseDate: Date | null | undefined,
  retentionMonths: number
): Date {
  const months = normalizeRetentionMonths(retentionMonths);
  const start = baseDate && !Number.isNaN(baseDate.getTime())
    ? new Date(baseDate.getTime())
    : new Date();
  start.setMonth(start.getMonth() + months);
  return start;
}

/** Returns remaining days until purgeAt (negative if overdue, null if unset). */
export function getDaysUntilPurge(
  purgeAt: Date | string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!purgeAt) return null;
  const d = purgeAt instanceof Date ? purgeAt : new Date(purgeAt);
  if (Number.isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatRetentionDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
  }).format(d);
}

export interface ArchivedEventCategorySummary {
  name: string;
  format: string;
  participantCount: number;
  winners: { title: string; participantName: string; participantCode: string; score?: number }[];
}

export interface ArchivedEventSummary {
  archivedAt: string;
  eventTitle: string;
  totalParticipants: number;
  totalJudges: number;
  categories: ArchivedEventCategorySummary[];
}
