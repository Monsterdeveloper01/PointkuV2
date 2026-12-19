export interface JudgeSessionPayload {
  eventId: string;
  judgeId: string;
  judgeName: string;
  authenticatedAt: string;
}

export interface JudgePinVerificationInput {
  pin: string;
  judgeName: string;
}

/** Map of categoryId -> allowed sectionIds (empty array or missing key = all sections). */
export type CriteriaAssignments = Record<string, string[]>;

export function sanitizeJudgePin(pin: string): string {
  return pin.trim().toUpperCase();
}

export function isValidJudgePinFormat(pin: string): boolean {
  const cleaned = sanitizeJudgePin(pin);
  return /^[A-Z0-9]{4,12}$/.test(cleaned);
}

/** Empty categoryIds grants access to all categories in the event. */
export function canJudgeAccessCategory(
  judgeCategoryIds: readonly string[],
  categoryId: string
): boolean {
  if (judgeCategoryIds.length === 0) return true;
  return judgeCategoryIds.includes(categoryId);
}

export function parseCriteriaAssignments(raw: unknown): CriteriaAssignments {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const result: CriteriaAssignments = {};
  for (const [catId, value] of Object.entries(raw as Record<string, unknown>)) {
    const cleanCatId = catId.trim();
    if (!cleanCatId || !Array.isArray(value)) continue;
    const sectionIds = Array.from(
      new Set(
        value
          .filter((id): id is string => typeof id === "string")
          .map((id) => id.trim())
          .filter(Boolean)
      )
    );
    if (sectionIds.length > 0) {
      result[cleanCatId] = sectionIds;
    }
  }
  return result;
}

/** Returns true if judge may score this section inside the given category. */
export function canJudgeAccessSection(
  assignments: unknown,
  categoryId: string,
  sectionId: string
): boolean {
  const parsed = parseCriteriaAssignments(assignments);
  const allowed = parsed[categoryId];
  if (!allowed || allowed.length === 0) {
    return true; // Backwards-compatible: null/missing/empty means all criteria allowed
  }
  return allowed.includes(sectionId);
}

/** Returns assigned section IDs for a category (or all sections if unrestricted). */
export function getAllowedSectionIds(
  assignments: unknown,
  categoryId: string,
  allSectionIds: readonly string[]
): string[] {
  const parsed = parseCriteriaAssignments(assignments);
  const allowed = parsed[categoryId];
  if (!allowed || allowed.length === 0) {
    return [...allSectionIds];
  }
  const allowedSet = new Set(allowed);
  return allSectionIds.filter((id) => allowedSet.has(id));
}

export function formatJudgeCriteriaSummary(
  assignments: unknown,
  categoryId: string,
  sections: readonly { id: string; title: string }[]
): string {
  if (sections.length === 0) return "Semua Kriteria";
  const parsed = parseCriteriaAssignments(assignments);
  const allowed = parsed[categoryId];
  if (!allowed || allowed.length === 0) {
    return "Semua Kriteria";
  }
  const titleMap = new Map(sections.map((s) => [s.id, s.title]));
  const labels = allowed
    .map((id) => titleMap.get(id))
    .filter((t): t is string => Boolean(t));
  return labels.length > 0 ? labels.join(", ") : "Semua Kriteria";
}
