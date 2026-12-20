import {
  DEFAULT_CATEGORY_RUBRIC_CONFIG,
  DEFAULT_EVENT_RUBRIC_CONFIG,
  calculateCategoryRubricScore,
  type CategoryRubricConfig,
  type EventRubricConfig,
  type RubricScoreData,
  type RubricScoringType,
  type RubricSection,
  type RubricSubCriterion,
  type RubricTierGroup,
  type WeightMode,
} from "./index";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const MAX_SECTIONS = 25;
const MAX_ITEMS_TOTAL = 100;
const WEIGHT_EPSILON = 0.001;

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function slugifyId(text: string, fallback: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || fallback;
}

function sanitizeId(raw: unknown, fallback: string): string {
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, "");
    if (cleaned) return cleaned;
  }
  return fallback;
}

function parseTierGroups(raw: unknown): RubricTierGroup[] {
  if (!Array.isArray(raw)) return [];
  const tiers: RubricTierGroup[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== "object") continue;
    const t = entry as Record<string, unknown>;
    const label = typeof t.label === "string" ? t.label.trim() : "";
    const rawValues = Array.isArray(t.values) ? t.values : [];
    const values = rawValues
      .map((v) => Number(v))
      .filter((v) => Number.isFinite(v) && v >= 0)
      .map((v) => roundToTwo(v));
    if (!label || values.length === 0) continue;
    tiers.push({
      id: sanitizeId(t.id, slugifyId(label, `tier-${i + 1}`)),
      label,
      values,
    });
  }
  return tiers;
}

function parseCategoryConfig(raw: unknown): CategoryRubricConfig {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_CATEGORY_RUBRIC_CONFIG;
  }

  const record = raw as Record<string, unknown>;
  const weightMode: WeightMode =
    record.weightMode === "PERCENTAGE" ? "PERCENTAGE" : "MULTIPLIER";
  const rawSections = Array.isArray(record.sections) ? record.sections : [];
  const sections: RubricSection[] = [];

  for (let sIdx = 0; sIdx < rawSections.length; sIdx++) {
    const sec = rawSections[sIdx];
    if (!sec || typeof sec !== "object") continue;
    const s = sec as Record<string, unknown>;
    const title = typeof s.title === "string" ? s.title.trim() : "";
    if (!title) continue;

    const rawItems = Array.isArray(s.items) ? s.items : [];
    const items: RubricSubCriterion[] = [];

    for (let iIdx = 0; iIdx < rawItems.length; iIdx++) {
      const it = rawItems[iIdx];
      if (!it || typeof it !== "object") continue;
      const item = it as Record<string, unknown>;
      const label = typeof item.label === "string" ? item.label.trim() : "";
      const weight = Number(item.weight);
      if (!label || !Number.isFinite(weight)) continue;

      const scoringType: RubricScoringType =
        item.scoringType === "TIERED" ? "TIERED" : "RANGE";

      if (scoringType === "TIERED") {
        items.push({
          id: sanitizeId(item.id, slugifyId(label, `item-${sIdx + 1}-${iIdx + 1}`)),
          label,
          ...(typeof item.description === "string" && item.description.trim()
            ? { description: item.description.trim() }
            : {}),
          weight: roundToTwo(weight),
          scoringType: "TIERED",
          tiers: parseTierGroups(item.tiers),
        });
      } else {
        const minScore = Number(item.minScore ?? 0);
        const maxScore = Number(item.maxScore ?? 100);
        items.push({
          id: sanitizeId(item.id, slugifyId(label, `item-${sIdx + 1}-${iIdx + 1}`)),
          label,
          ...(typeof item.description === "string" && item.description.trim()
            ? { description: item.description.trim() }
            : {}),
          weight: roundToTwo(weight),
          scoringType: "RANGE",
          minScore: Number.isFinite(minScore) ? roundToTwo(minScore) : 0,
          maxScore: Number.isFinite(maxScore) ? roundToTwo(maxScore) : 100,
        });
      }
    }

    const judgeAggregation =
      s.judgeAggregation === "AVG"
        ? "AVG"
        : s.judgeAggregation === "SUM"
          ? "SUM"
          : undefined;

    sections.push({
      id: sanitizeId(s.id, slugifyId(title, `section-${sIdx + 1}`)),
      title,
      ...(typeof s.description === "string" && s.description.trim()
        ? { description: s.description.trim() }
        : {}),
      ...(judgeAggregation ? { judgeAggregation } : {}),
      items,
    });
  }

  return { weightMode, sections };
}

export function parseEventRubricConfig(raw: unknown): EventRubricConfig {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_EVENT_RUBRIC_CONFIG;
  }

  const record = raw as Record<string, unknown>;
  const rawByCategory =
    record.byCategory && typeof record.byCategory === "object"
      ? (record.byCategory as Record<string, unknown>)
      : {};

  const byCategory: Record<string, CategoryRubricConfig> = {};
  for (const [categoryId, value] of Object.entries(rawByCategory)) {
    if (!categoryId.trim()) continue;
    byCategory[categoryId] = parseCategoryConfig(value);
  }

  return {
    version: 2,
    byCategory,
  };
}

export function getCategoryRubricConfig(
  raw: unknown,
  categoryId: string
): CategoryRubricConfig {
  const eventConfig = parseEventRubricConfig(raw);
  return eventConfig.byCategory[categoryId] ?? DEFAULT_CATEGORY_RUBRIC_CONFIG;
}

export function getTotalCategoryWeight(
  sections: readonly RubricSection[]
): number {
  const total = sections.reduce(
    (secSum, section) =>
      secSum +
      section.items.reduce((itemSum, item) => {
        const w = Number(item.weight);
        return Number.isFinite(w) ? itemSum + w : itemSum;
      }, 0),
    0
  );
  return roundToTwo(total);
}

export function countCategoryItems(config: CategoryRubricConfig): number {
  return config.sections.reduce((sum, s) => sum + s.items.length, 0);
}

export function validateCategoryRubricConfig(
  input: unknown
): ValidationResult<CategoryRubricConfig> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Format konfigurasi rubrik tidak valid." };
  }

  const record = input as Record<string, unknown>;
  const weightMode: WeightMode =
    record.weightMode === "PERCENTAGE" ? "PERCENTAGE" : "MULTIPLIER";
  const rawSections = record.sections;

  if (!Array.isArray(rawSections) || rawSections.length === 0) {
    return { ok: false, error: "Tambahkan minimal 1 Kriteria Utama (Section)." };
  }
  if (rawSections.length > MAX_SECTIONS) {
    return {
      ok: false,
      error: `Maksimal ${MAX_SECTIONS} Kriteria Utama per jenjang.`,
    };
  }

  const usedSectionIds = new Set<string>();
  const usedItemIds = new Set<string>();
  const sections: RubricSection[] = [];
  let totalItems = 0;

  for (let sIdx = 0; sIdx < rawSections.length; sIdx++) {
    const rawSec = rawSections[sIdx];
    if (!rawSec || typeof rawSec !== "object") {
      return {
        ok: false,
        error: `Data Kriteria Utama #${sIdx + 1} tidak valid.`,
      };
    }

    const s = rawSec as Record<string, unknown>;
    const title = typeof s.title === "string" ? s.title.trim() : "";
    if (!title || title.length > 100) {
      return {
        ok: false,
        error: `Nama Kriteria Utama #${sIdx + 1} wajib diisi (1–100 karakter).`,
      };
    }

    const secDesc = typeof s.description === "string" ? s.description.trim() : "";
    if (secDesc.length > 240) {
      return {
        ok: false,
        error: `Deskripsi Kriteria Utama "${title}" maksimal 240 karakter.`,
      };
    }

    const rawItems = s.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return {
        ok: false,
        error: `Kriteria Utama "${title}" wajib memiliki minimal 1 Sub-Kriteria.`,
      };
    }

    let sectionId = sanitizeId(s.id, slugifyId(title, `section-${sIdx + 1}`));
    let secSuffix = 2;
    while (usedSectionIds.has(sectionId)) {
      sectionId = `${sanitizeId(s.id, slugifyId(title, `section-${sIdx + 1}`))}-${secSuffix++}`;
    }
    usedSectionIds.add(sectionId);

    const items: RubricSubCriterion[] = [];

    for (let iIdx = 0; iIdx < rawItems.length; iIdx++) {
      totalItems += 1;
      if (totalItems > MAX_ITEMS_TOTAL) {
        return {
          ok: false,
          error: `Maksimal ${MAX_ITEMS_TOTAL} Sub-Kriteria per jenjang.`,
        };
      }

      const rawItem = rawItems[iIdx];
      if (!rawItem || typeof rawItem !== "object") {
        return {
          ok: false,
          error: `Sub-Kriteria #${iIdx + 1} di "${title}" tidak valid.`,
        };
      }

      const it = rawItem as Record<string, unknown>;
      const label = typeof it.label === "string" ? it.label.trim() : "";
      if (!label || label.length > 120) {
        return {
          ok: false,
          error: `Nama Sub-Kriteria #${iIdx + 1} di "${title}" wajib diisi (1–120 karakter).`,
        };
      }

      const itemDesc =
        typeof it.description === "string" ? it.description.trim() : "";
      if (itemDesc.length > 240) {
        return {
          ok: false,
          error: `Deskripsi Sub-Kriteria "${label}" maksimal 240 karakter.`,
        };
      }

      const weight = Number(it.weight);
      if (!Number.isFinite(weight) || weight <= 0 || weight > 1000) {
        return {
          ok: false,
          error: `Bobot/pengali "${label}" harus angka lebih dari 0 (maks 1.000).`,
        };
      }

      let itemId = sanitizeId(
        it.id,
        slugifyId(label, `item-${sIdx + 1}-${iIdx + 1}`)
      );
      let itemSuffix = 2;
      while (usedItemIds.has(itemId)) {
        itemId = `${sanitizeId(it.id, slugifyId(label, `item-${sIdx + 1}-${iIdx + 1}`))}-${itemSuffix++}`;
      }
      usedItemIds.add(itemId);

      const scoringType: RubricScoringType =
        it.scoringType === "TIERED" ? "TIERED" : "RANGE";

      if (scoringType === "TIERED") {
        const rawTiers = it.tiers;
        if (!Array.isArray(rawTiers) || rawTiers.length === 0) {
          return {
            ok: false,
            error: `Sub-Kriteria "${label}" bertipe Tiered wajib memiliki minimal 1 grup predikat.`,
          };
        }

        const usedValues = new Set<number>();
        const usedTierIds = new Set<string>();
        const tiers: RubricTierGroup[] = [];

        for (let tIdx = 0; tIdx < rawTiers.length; tIdx++) {
          const rawTier = rawTiers[tIdx];
          if (!rawTier || typeof rawTier !== "object") {
            return {
              ok: false,
              error: `Grup predikat #${tIdx + 1} pada "${label}" tidak valid.`,
            };
          }
          const t = rawTier as Record<string, unknown>;
          const tierLabel = typeof t.label === "string" ? t.label.trim() : "";
          if (!tierLabel || tierLabel.length > 50) {
            return {
              ok: false,
              error: `Label predikat #${tIdx + 1} pada "${label}" wajib diisi (1–50 karakter).`,
            };
          }

          if (!Array.isArray(t.values) || t.values.length === 0) {
            return {
              ok: false,
              error: `Predikat "${tierLabel}" pada "${label}" wajib memiliki minimal 1 nilai angka.`,
            };
          }

          const values: number[] = [];
          for (const rawVal of t.values) {
            const num = Number(rawVal);
            if (!Number.isFinite(num) || num < 0 || num > 10000) {
              return {
                ok: false,
                error: `Nilai pada predikat "${tierLabel}" ("${label}") harus angka 0–10.000.`,
              };
            }
            const rounded = roundToTwo(num);
            if (usedValues.has(rounded)) {
              return {
                ok: false,
                error: `Nilai duplikat (${rounded}) ditemukan pada Sub-Kriteria "${label}".`,
              };
            }
            usedValues.add(rounded);
            values.push(rounded);
          }

          let tierId = sanitizeId(
            t.id,
            slugifyId(tierLabel, `tier-${tIdx + 1}`)
          );
          let tSuffix = 2;
          while (usedTierIds.has(tierId)) {
            tierId = `${sanitizeId(t.id, slugifyId(tierLabel, `tier-${tIdx + 1}`))}-${tSuffix++}`;
          }
          usedTierIds.add(tierId);

          tiers.push({
            id: tierId,
            label: tierLabel,
            values,
          });
        }

        items.push({
          id: itemId,
          label,
          ...(itemDesc ? { description: itemDesc } : {}),
          weight: roundToTwo(weight),
          scoringType: "TIERED",
          tiers,
        });
      } else {
        const minScore = it.minScore === undefined ? 0 : Number(it.minScore);
        const maxScore = it.maxScore === undefined ? 100 : Number(it.maxScore);
        if (
          !Number.isFinite(minScore) ||
          !Number.isFinite(maxScore) ||
          minScore < 0 ||
          maxScore > 10000 ||
          minScore >= maxScore
        ) {
          return {
            ok: false,
            error: `Rentang nilai "${label}" tidak valid (minimal harus >= 0 dan lebih kecil dari maksimal).`,
          };
        }

        items.push({
          id: itemId,
          label,
          ...(itemDesc ? { description: itemDesc } : {}),
          weight: roundToTwo(weight),
          scoringType: "RANGE",
          minScore: roundToTwo(minScore),
          maxScore: roundToTwo(maxScore),
        });
      }
    }

    const judgeAggregation =
      s.judgeAggregation === "AVG"
        ? "AVG"
        : s.judgeAggregation === "SUM"
          ? "SUM"
          : undefined;

    sections.push({
      id: sectionId,
      title,
      ...(secDesc ? { description: secDesc } : {}),
      ...(judgeAggregation ? { judgeAggregation } : {}),
      items,
    });
  }

  if (weightMode === "PERCENTAGE") {
    const totalWeight = getTotalCategoryWeight(sections);
    if (Math.abs(totalWeight - 100) >= WEIGHT_EPSILON) {
      return {
        ok: false,
        error: `Pada mode Bobot Persen, total seluruh bobot Sub-Kriteria wajib tepat 100% (saat ini ${totalWeight}%).`,
      };
    }
  }

  return {
    ok: true,
    data: {
      weightMode,
      sections,
    },
  };
}

export function validateCategoryJudgeScores(
  config: CategoryRubricConfig,
  rawScores: Record<string, unknown>,
  notes?: unknown,
  categoryId?: string
):
  | { ok: true; scoreData: RubricScoreData; totalScore: number }
  | { ok: false; error: string } {
  const items = config.sections.flatMap((s) => s.items);
  if (items.length === 0) {
    return {
      ok: false,
      error: "Rubrik penilaian untuk jenjang ini belum diatur oleh panitia.",
    };
  }

  if (!rawScores || typeof rawScores !== "object") {
    return { ok: false, error: "Data nilai tidak valid." };
  }

  const scores: Record<string, number> = {};

  for (const item of items) {
    const rawValue = rawScores[item.id];
    if (rawValue === undefined || rawValue === null || rawValue === "") {
      return {
        ok: false,
        error: `Nilai untuk "${item.label}" wajib dipilih/diisi.`,
      };
    }

    const numeric = roundToTwo(Number(rawValue));
    if (!Number.isFinite(numeric)) {
      return {
        ok: false,
        error: `Nilai untuk "${item.label}" harus berupa angka yang valid.`,
      };
    }

    if (item.scoringType === "TIERED") {
      const allowed = new Set(
        (item.tiers ?? []).flatMap((tier) => tier.values.map((v) => roundToTwo(v)))
      );
      if (!allowed.has(numeric)) {
        return {
          ok: false,
          error: `Nilai ${numeric} untuk "${item.label}" tidak sesuai pilihan predikat yang tersedia.`,
        };
      }
    } else {
      const min = item.minScore ?? 0;
      const max = item.maxScore ?? 100;
      if (numeric < min || numeric > max) {
        return {
          ok: false,
          error: `Nilai "${item.label}" harus berada di rentang ${min}–${max}.`,
        };
      }
    }

    scores[item.id] = numeric;
  }

  const cleanNotes = typeof notes === "string" ? notes.trim() : "";
  if (cleanNotes.length > 1000) {
    return { ok: false, error: "Catatan juri maksimal 1.000 karakter." };
  }

  const totalScore = calculateCategoryRubricScore(config, scores);

  return {
    ok: true,
    scoreData: {
      ...(categoryId ? { categoryId } : {}),
      scores,
      ...(cleanNotes ? { notes: cleanNotes } : {}),
    },
    totalScore,
  };
}
