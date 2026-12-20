import type { PointkuModuleDefinition } from "@/core/types/module";
import type {
  CategoryRubricConfig,
  EventRubricConfig,
  RubricSubCriterion,
  RubricTierGroup,
} from "./types";

export type {
  CategoryRubricConfig,
  EventRubricConfig,
  RubricModuleConfig,
  RubricScoreData,
  RubricScoringType,
  RubricSection,
  RubricSubCriterion,
  RubricTierGroup,
  WeightMode,
} from "./types";

export const DEFAULT_TIER_GROUPS: RubricTierGroup[] = [
  { id: "cukup", label: "CUKUP", values: [1, 2, 3] },
  { id: "baik", label: "BAIK", values: [4, 5, 6] },
  { id: "sangat-baik", label: "SANGAT BAIK", values: [7, 8, 9] },
];

export const DEFAULT_CATEGORY_RUBRIC_CONFIG: CategoryRubricConfig = {
  weightMode: "MULTIPLIER",
  sections: [],
};

export const DEFAULT_EVENT_RUBRIC_CONFIG: EventRubricConfig = {
  version: 2,
  byCategory: {},
};

export const rubricModule: PointkuModuleDefinition<EventRubricConfig> = {
  slug: "rubric",
  name: "Modul Inti Penjurian",
  description:
    "Modul penilaian bertingkat (Kriteria Utama & Sub-Kriteria) per jenjang dengan dukungan skala Range dan predikat Tiered.",
  defaultPrice: 35000,
  category: "scoring",
  defaultConfig: DEFAULT_EVENT_RUBRIC_CONFIG,
};

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getItemMaxScore(item: RubricSubCriterion): number {
  if (item.scoringType === "TIERED") {
    const allValues = (item.tiers ?? []).flatMap((tier) => tier.values);
    return allValues.length > 0 ? Math.max(...allValues) : 0;
  }
  return typeof item.maxScore === "number" && Number.isFinite(item.maxScore)
    ? item.maxScore
    : 0;
}

export function calculateCategoryRubricScore(
  config: CategoryRubricConfig,
  scores: Record<string, number>
): number {
  const items = config.sections.flatMap((section) => section.items);
  if (items.length === 0) return 0;

  if (config.weightMode === "PERCENTAGE") {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    if (totalWeight <= 0) return 0;

    const weightedSum = items.reduce((sum, item) => {
      const raw = scores[item.id] ?? 0;
      const max = getItemMaxScore(item);
      const normalized = max > 0 ? raw / max : 0;
      return sum + normalized * item.weight;
    }, 0);

    return roundToTwo((weightedSum / totalWeight) * 100);
  }

  // MULTIPLIER mode: totalScore = sum(rawScore * weight)
  const total = items.reduce((sum, item) => {
    const raw = scores[item.id] ?? 0;
    return sum + raw * item.weight;
  }, 0);

  return roundToTwo(total);
}
