import type { CategoryRubricConfig } from "@/modules/rubric";
import {
  applyPenaltyToScore,
  groupPenaltiesByParticipant,
} from "@/modules/rubric/penalty";
import {
  aggregateLeaderboardByCriteria,
  type CriteriaScoreRowInput,
} from "./criteria-aggregate";
import type { LeaderboardParticipantInput } from "./aggregate";

export type AwardSourceType =
  | "TOTAL_FINAL"
  | "TOTAL_RAW"
  | "CRITERIA"
  | "CRITERIA_FINAL";

export interface AwardRuleInput {
  id: string;
  name: string;
  sourceType: string;
  criteriaIds?: unknown;
  rankStart: number;
  rankEnd: number;
  sortOrder: number;
}

export interface AwardWinner {
  rank: number;
  titleLabel: string;
  participantId: string;
  participantCode: string;
  participantName: string;
  score: number;
  totalFinalScore: number;
  isTied: boolean;
}

export interface ComputedAwardResult {
  ruleId: string;
  name: string;
  sourceType: AwardSourceType;
  sourceLabel: string;
  criteriaIds: string[];
  rankStart: number;
  rankEnd: number;
  sortOrder: number;
  winners: AwardWinner[];
}

export function parseCriteriaIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim())
        .filter(Boolean)
    )
  );
}

export function normalizeAwardSourceType(raw: string): AwardSourceType {
  if (raw === "TOTAL_RAW") return "TOTAL_RAW";
  if (raw === "CRITERIA") return "CRITERIA";
  if (raw === "CRITERIA_FINAL") return "CRITERIA_FINAL";
  return "TOTAL_FINAL";
}

export function isCriteriaSourceType(sourceType: AwardSourceType): boolean {
  return sourceType === "CRITERIA" || sourceType === "CRITERIA_FINAL";
}

export function validateAwardRuleInput(input: {
  name: string;
  sourceType: string;
  criteriaIds?: unknown;
  rankStart: unknown;
  rankEnd: unknown;
  sortOrder?: unknown;
}):
  | {
      ok: true;
      data: {
        name: string;
        sourceType: AwardSourceType;
        criteriaIds: string[];
        rankStart: number;
        rankEnd: number;
        sortOrder: number;
      };
    }
  | { ok: false; error: string } {
  const name = input.name.trim();
  const sourceType = normalizeAwardSourceType(input.sourceType);
  const criteriaIds = isCriteriaSourceType(sourceType)
    ? parseCriteriaIds(input.criteriaIds)
    : [];
  const rankStart = Number(input.rankStart);
  const rankEnd = Number(input.rankEnd);
  const sortOrder =
    input.sortOrder === undefined || input.sortOrder === ""
      ? 0
      : Number(input.sortOrder);

  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Nama gelar juara harus 2–80 karakter." };
  }
  if (isCriteriaSourceType(sourceType) && criteriaIds.length === 0) {
    return {
      ok: false,
      error: "Pilih minimal 1 Kriteria Utama untuk sumber Kriteria Khusus.",
    };
  }
  if (!Number.isInteger(rankStart) || rankStart < 1 || rankStart > 999) {
    return { ok: false, error: "Peringkat awal harus bilangan bulat 1–999." };
  }
  if (!Number.isInteger(rankEnd) || rankEnd < rankStart || rankEnd > 999) {
    return {
      ok: false,
      error: "Peringkat akhir harus bilangan bulat ≥ peringkat awal.",
    };
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    return { ok: false, error: "Urutan tampil harus bilangan bulat 0–9999." };
  }

  return {
    ok: true,
    data: {
      name,
      sourceType,
      criteriaIds,
      rankStart,
      rankEnd,
      sortOrder,
    },
  };
}

/**
 * Centralized server helper to compute award winners for one Category.
 * Uses per-sub-criterion averaging from criteriaAssignments judges for CRITERIA.
 * Tie-breaker: secondary sort by TOTAL_FINAL descending, then participantCode.
 */
export function computeAwardsForCategory({
  rules,
  participants,
  scores,
  penaltyLogs,
  rubricConfig,
}: {
  rules: readonly AwardRuleInput[];
  participants: readonly LeaderboardParticipantInput[];
  scores: readonly CriteriaScoreRowInput[];
  penaltyLogs: readonly {
    id: string;
    participantId: string;
    label: string;
    pointsPerUnit: number;
    qty: number;
    totalDeduction: number;
    note: string | null;
    recordedBy: string;
    createdAt: Date | string;
  }[];
  rubricConfig: CategoryRubricConfig | null | undefined;
}): ComputedAwardResult[] {
  if (rules.length === 0) return [];

  const totalRows = aggregateLeaderboardByCriteria(
    participants,
    scores,
    rubricConfig
  );
  const penaltiesByParticipant = groupPenaltiesByParticipant([...penaltyLogs]);

  const rawByParticipant = new Map<string, number | null>();
  const finalByParticipant = new Map<string, number | null>();

  for (const row of totalRows) {
    const deduction =
      penaltiesByParticipant.get(row.participantId)?.totalDeduction ?? 0;
    rawByParticipant.set(row.participantId, row.averageScore);
    finalByParticipant.set(
      row.participantId,
      row.averageScore !== null
        ? applyPenaltyToScore(row.averageScore, deduction)
        : null
    );
  }

  const sectionTitleMap = new Map(
    (rubricConfig?.sections ?? []).map((s) => [s.id, s.title])
  );

  const sortedRules = [...rules].sort((a, b) =>
    a.sortOrder !== b.sortOrder
      ? a.sortOrder - b.sortOrder
      : a.name.localeCompare(b.name, "id")
  );

  return sortedRules.map((rule) => {
    const sourceType = normalizeAwardSourceType(rule.sourceType);
    const criteriaIds = isCriteriaSourceType(sourceType)
      ? parseCriteriaIds(rule.criteriaIds)
      : [];

    let sourceLabel = "Nilai Akhir (Setelah Penalti)";
    const candidateScoreMap = new Map<string, number | null>();

    if (sourceType === "TOTAL_RAW") {
      sourceLabel = "Nilai Murni (Sebelum Penalti)";
      for (const p of participants) {
        candidateScoreMap.set(p.id, rawByParticipant.get(p.id) ?? null);
      }
    } else if (isCriteriaSourceType(sourceType) && rubricConfig) {
      const applyPenalty = sourceType === "CRITERIA_FINAL";
      const names = criteriaIds
        .map((id) => sectionTitleMap.get(id))
        .filter((n): n is string => Boolean(n));
      const suffix = applyPenalty ? " (Setelah Penalti)" : " (Murni)";
      sourceLabel =
        names.length > 0
          ? `Kriteria${suffix}: ${names.join(", ")}`
          : `Kriteria Khusus${suffix}`;

      const filteredRubric: CategoryRubricConfig = {
        ...rubricConfig,
        sections: rubricConfig.sections.filter((sec) =>
          criteriaIds.includes(sec.id)
        ),
      };
      const criteriaRows = aggregateLeaderboardByCriteria(
        participants,
        scores,
        filteredRubric
      );
      for (const row of criteriaRows) {
        if (row.averageScore === null) {
          candidateScoreMap.set(row.participantId, null);
        } else if (applyPenalty) {
          const deduction =
            penaltiesByParticipant.get(row.participantId)?.totalDeduction ?? 0;
          candidateScoreMap.set(
            row.participantId,
            applyPenaltyToScore(row.averageScore, deduction)
          );
        } else {
          candidateScoreMap.set(row.participantId, row.averageScore);
        }
      }
    } else {
      for (const p of participants) {
        candidateScoreMap.set(p.id, finalByParticipant.get(p.id) ?? null);
      }
    }

    const scored = participants
      .map((p) => {
        const score = candidateScoreMap.get(p.id) ?? null;
        const totalFinalScore = finalByParticipant.get(p.id) ?? 0;
        return { p, score, totalFinalScore };
      })
      .filter(
        (entry): entry is { p: LeaderboardParticipantInput; score: number; totalFinalScore: number } =>
          entry.score !== null && Number.isFinite(entry.score)
      )
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.totalFinalScore !== a.totalFinalScore) {
          return b.totalFinalScore - a.totalFinalScore;
        }
        return a.p.code.localeCompare(b.p.code);
      });

    // Count occurrences of exact primary score to flag ties accurately
    const scoreFreq = new Map<number, number>();
    for (const item of scored) {
      scoreFreq.set(item.score, (scoreFreq.get(item.score) ?? 0) + 1);
    }

    const startIdx = Math.max(0, rule.rankStart - 1);
    const endIdx = Math.min(scored.length, rule.rankEnd);
    const isSingle = rule.rankStart === rule.rankEnd;

    const winners: AwardWinner[] = [];
    for (let i = startIdx; i < endIdx; i++) {
      const entry = scored[i];
      const rank = i + 1;
      const relativeOrder = i - startIdx + 1;
      const titleLabel = isSingle
        ? rule.name
        : `${rule.name} ${relativeOrder}`;

      winners.push({
        rank,
        titleLabel,
        participantId: entry.p.id,
        participantCode: entry.p.code,
        participantName: entry.p.name,
        score: entry.score,
        totalFinalScore: entry.totalFinalScore,
        isTied: (scoreFreq.get(entry.score) ?? 0) > 1,
      });
    }

    return {
      ruleId: rule.id,
      name: rule.name,
      sourceType,
      sourceLabel,
      criteriaIds,
      rankStart: rule.rankStart,
      rankEnd: rule.rankEnd,
      sortOrder: rule.sortOrder,
      winners,
    };
  });
}
