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
