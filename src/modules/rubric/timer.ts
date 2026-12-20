export type TimerMode = "GLOBAL" | "SEGMENTED";
export type TimerPenaltyUnit = "SECOND" | "CUSTOM_SECONDS" | "MINUTE";
export type TimerRoundingMode = "CEIL" | "FLOOR";

export interface TimerSegmentConfig {
  id: string;
  name: string;
  durationSeconds: number;
}

export interface TimerConfigDTO {
  id?: string;
  categoryId: string;
  mode: TimerMode;
  maxTotalSeconds: number;
  allowCarryOver: boolean;
  segments: TimerSegmentConfig[];
  gracePeriodSeconds: number;
  penaltyUnit: TimerPenaltyUnit;
  penaltyUnitValue: number;
  penaltyPoints: number;
  roundingMode: TimerRoundingMode;
  maxPenaltyPoints: number | null;
}

export interface TimerSegmentUsage {
  id: string;
  name: string;
  limitSeconds: number;
  usedSeconds: number;
}

export interface TimerCalculationResult {
  totalActiveSeconds: number;
  totalLimitSeconds: number;
  rawOvertimeSeconds: number;
  billableOvertimeSeconds: number;
  units: number;
  calculatedPenalty: number;
  penaltyReason: string;
}

export function formatSecondsMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function parseTimerSegments(raw: unknown): TimerSegmentConfig[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const obj = item as Record<string, unknown>;
      const name = typeof obj.name === "string" ? obj.name.trim() : "";
      const duration = Math.floor(Number(obj.durationSeconds));
      if (!name || !Number.isFinite(duration) || duration <= 0) return null;
      const id =
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `seg-${idx + 1}`;
      return { id, name: name.slice(0, 60), durationSeconds: duration };
    })
    .filter((s): s is TimerSegmentConfig => Boolean(s));
}

export function normalizeTimerConfig(
  categoryId: string,
  raw?: {
    id?: string;
    mode?: string;
    maxTotalSeconds?: number;
    allowCarryOver?: boolean;
    segments?: unknown;
    gracePeriodSeconds?: number;
    penaltyUnit?: string;
    penaltyUnitValue?: number;
    penaltyPoints?: number;
    roundingMode?: string;
    maxPenaltyPoints?: number | null;
  } | null
): TimerConfigDTO {
  const mode: TimerMode = raw?.mode === "SEGMENTED" ? "SEGMENTED" : "GLOBAL";
  const penaltyUnit: TimerPenaltyUnit =
    raw?.penaltyUnit === "SECOND"
      ? "SECOND"
      : raw?.penaltyUnit === "CUSTOM_SECONDS"
        ? "CUSTOM_SECONDS"
        : "MINUTE";
  const roundingMode: TimerRoundingMode =
    raw?.roundingMode === "FLOOR" ? "FLOOR" : "CEIL";
  const segments = parseTimerSegments(raw?.segments);

  return {
    id: raw?.id,
    categoryId,
    mode,
    maxTotalSeconds:
      typeof raw?.maxTotalSeconds === "number" && raw.maxTotalSeconds > 0
        ? Math.floor(raw.maxTotalSeconds)
        : 720,
    allowCarryOver: raw?.allowCarryOver !== false,
    segments:
      segments.length > 0
        ? segments
        : [
            { id: "pbb", name: "PBB", durationSeconds: 360 },
            { id: "vafor", name: "Variasi Formasi", durationSeconds: 180 },
          ],
    gracePeriodSeconds:
      typeof raw?.gracePeriodSeconds === "number" && raw.gracePeriodSeconds >= 0
        ? Math.floor(raw.gracePeriodSeconds)
        : 0,
    penaltyUnit,
    penaltyUnitValue:
      typeof raw?.penaltyUnitValue === "number" && raw.penaltyUnitValue >= 1
        ? Math.floor(raw.penaltyUnitValue)
        : 1,
    penaltyPoints:
      typeof raw?.penaltyPoints === "number" && raw.penaltyPoints >= 0
        ? raw.penaltyPoints
        : 5,
    roundingMode,
    maxPenaltyPoints:
      typeof raw?.maxPenaltyPoints === "number" && raw.maxPenaltyPoints > 0
        ? raw.maxPenaltyPoints
        : null,
  };
}

/** Calculates total active time, overtime (with carry-over option), and automatic penalty points. */
export function calculateTimerPenalty(
  config: TimerConfigDTO,
  totalActiveSeconds: number,
  segmentDurations?: readonly TimerSegmentUsage[]
): TimerCalculationResult {
  const safeTotal = Math.max(0, Math.floor(totalActiveSeconds));
  const segSum =
    config.mode === "SEGMENTED" && config.segments.length > 0
      ? config.segments.reduce((acc, s) => acc + s.durationSeconds, 0)
      : config.maxTotalSeconds;
  const totalLimitSeconds =
    config.mode === "SEGMENTED" ? segSum : Math.max(1, config.maxTotalSeconds);

  let rawOvertimeSeconds = 0;

  if (
    config.mode === "SEGMENTED" &&
    !config.allowCarryOver &&
    segmentDurations &&
    segmentDurations.length > 0
  ) {
    // Non-carry-over: sum overtime of each segment independently
    rawOvertimeSeconds = segmentDurations.reduce((acc, seg) => {
      const over = Math.max(0, Math.floor(seg.usedSeconds) - Math.max(0, Math.floor(seg.limitSeconds)));
      return acc + over;
    }, 0);
  } else {
    // GLOBAL or SEGMENTED with carry-over: compare total active time against total limit
    rawOvertimeSeconds = Math.max(0, safeTotal - totalLimitSeconds);
  }

  const grace = Math.max(0, Math.floor(config.gracePeriodSeconds));
  const billableOvertimeSeconds = Math.max(0, rawOvertimeSeconds - grace);

  const unitSeconds =
    config.penaltyUnit === "SECOND"
      ? 1
      : config.penaltyUnit === "CUSTOM_SECONDS"
        ? Math.max(1, Math.floor(config.penaltyUnitValue))
        : 60;

  let units = 0;
  if (billableOvertimeSeconds > 0) {
    units =
      config.roundingMode === "FLOOR"
        ? Math.floor(billableOvertimeSeconds / unitSeconds)
        : Math.ceil(billableOvertimeSeconds / unitSeconds);
  }

  const rawPenalty = Math.round(units * Math.max(0, config.penaltyPoints) * 100) / 100;
  const calculatedPenalty =
    config.maxPenaltyPoints !== null && config.maxPenaltyPoints > 0
      ? Math.min(rawPenalty, config.maxPenaltyPoints)
      : rawPenalty;

  const penaltyReason =
    billableOvertimeSeconds > 0
      ? `Kelebihan waktu tampil ${formatSecondsMMSS(billableOvertimeSeconds)} (Total ${formatSecondsMMSS(safeTotal)} / Batas ${formatSecondsMMSS(totalLimitSeconds)})`
      : `Tepat waktu (${formatSecondsMMSS(safeTotal)} / Batas ${formatSecondsMMSS(totalLimitSeconds)})`;

  return {
    totalActiveSeconds: safeTotal,
    totalLimitSeconds,
    rawOvertimeSeconds,
    billableOvertimeSeconds,
    units,
    calculatedPenalty,
    penaltyReason,
  };
}
