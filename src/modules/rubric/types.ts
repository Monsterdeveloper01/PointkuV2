export type RubricScoringType = "RANGE" | "TIERED";

export type WeightMode = "MULTIPLIER" | "PERCENTAGE";

export type JudgeAggregationMode = "SUM" | "AVG";

export interface RubricTierGroup {
  id: string;
  label: string;
  values: number[];
}

export interface RubricSubCriterion {
  id: string;
  label: string;
  description?: string;
  weight: number;
  scoringType: RubricScoringType;
  minScore?: number;
  maxScore?: number;
  tiers?: RubricTierGroup[];
}

export interface RubricSection {
  id: string;
  title: string;
  description?: string;
  judgeAggregation?: JudgeAggregationMode;
  items: RubricSubCriterion[];
}

export interface CategoryRubricConfig {
  weightMode: WeightMode;
  sections: RubricSection[];
}

export interface EventRubricConfig {
  version: 2;
  byCategory: Record<string, CategoryRubricConfig>;
}

// Keep alias compatible with registry contract
export type RubricModuleConfig = EventRubricConfig;

export interface RubricScoreData {
  categoryId?: string;
  scores: Record<string, number>;
  notes?: string;
}
