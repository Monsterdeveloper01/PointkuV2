"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import { isDemoEventId, isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  parseCriteriaIds,
  validateAwardRuleInput,
} from "@/modules/leaderboard/awards";
import { parseEventRubricConfig } from "@/modules/rubric/validation";

async function assertEventOwner(eventId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || isDemoUserEmail(user.email) || isDemoEventId(eventId)) return false;
  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: { id: true, status: true, paymentStatus: true },
  });
  return Boolean(event && isEventPaymentUnlocked(event));
}

function revalidateAwardPaths(eventId: string) {
  revalidatePath(`/events/${eventId}`);
  revalidatePath(`/events/${eventId}/awards`);
  revalidatePath(`/events/${eventId}/leaderboard`);
  revalidatePath(`/events/${eventId}/reports`);
}

export async function addAwardRuleAction(
  eventId: string,
  categoryId: string,
  input: {
    name: string;
    sourceType: string;
    criteriaIds?: string[];
    rankStart: unknown;
    rankEnd: unknown;
    sortOrder?: unknown;
  }
): Promise<ActionResult<{ awardRuleId: string }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "Event atau jenjang tidak valid." };
  }

  const validated = validateAwardRuleInput(input);
  if (!validated.ok) return validated;

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const category = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!category) {
      return { ok: false, error: "Jenjang tidak ditemukan pada event ini." };
    }

    const created = await prisma.awardRule.create({
      data: {
        eventId: cleanEventId,
        categoryId: cleanCategoryId,
        name: validated.data.name,
        sourceType: validated.data.sourceType,
        criteriaIds:
          validated.data.criteriaIds.length > 0
            ? (validated.data.criteriaIds as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        rankStart: validated.data.rankStart,
        rankEnd: validated.data.rankEnd,
        sortOrder: validated.data.sortOrder,
      },
      select: { id: true },
    });

    revalidateAwardPaths(cleanEventId);
    return { ok: true, awardRuleId: created.id };
  } catch (error) {
    console.error("addAwardRuleAction error:", error);
    return { ok: false, error: "Gagal menambahkan aturan juara." };
  }
}

export async function updateAwardRuleAction(
  eventId: string,
  awardRuleId: string,
  input: {
    name: string;
    sourceType: string;
    criteriaIds?: string[];
    rankStart: unknown;
    rankEnd: unknown;
    sortOrder?: unknown;
  }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanRuleId = awardRuleId.trim();
  if (!cleanEventId || !cleanRuleId) {
    return { ok: false, error: "Parameter aturan juara tidak valid." };
  }

  const validated = validateAwardRuleInput(input);
  if (!validated.ok) return validated;

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const updated = await prisma.awardRule.updateMany({
      where: { id: cleanRuleId, eventId: cleanEventId },
      data: {
        name: validated.data.name,
        sourceType: validated.data.sourceType,
        criteriaIds:
          validated.data.criteriaIds.length > 0
            ? (validated.data.criteriaIds as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        rankStart: validated.data.rankStart,
        rankEnd: validated.data.rankEnd,
        sortOrder: validated.data.sortOrder,
      },
    });
    if (updated.count === 0) {
      return { ok: false, error: "Aturan juara tidak ditemukan." };
    }

    revalidateAwardPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("updateAwardRuleAction error:", error);
    return { ok: false, error: "Gagal memperbarui aturan juara." };
  }
}

export async function deleteAwardRuleAction(
  eventId: string,
  awardRuleId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanRuleId = awardRuleId.trim();
  if (!cleanEventId || !cleanRuleId) {
    return { ok: false, error: "Parameter aturan juara tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const deleted = await prisma.awardRule.deleteMany({
      where: { id: cleanRuleId, eventId: cleanEventId },
    });
    if (deleted.count === 0) {
      return { ok: false, error: "Aturan juara tidak ditemukan." };
    }

    revalidateAwardPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deleteAwardRuleAction error:", error);
    return { ok: false, error: "Gagal menghapus aturan juara." };
  }
}

export async function copyAwardRulesToCategoriesAction(
  eventId: string,
  sourceCategoryId: string,
  targetCategoryIds: string[]
): Promise<
  ActionResult<{
    copiedCount: number;
    targetCount: number;
    unmatchedCriteriaCount: number;
  }>
> {
  const cleanEventId = eventId.trim();
  const cleanSourceId = sourceCategoryId.trim();
  const cleanTargets = Array.from(
    new Set(
      targetCategoryIds
        .map((id) => id.trim())
        .filter((id) => id && id !== cleanSourceId)
    )
  );

  if (!cleanEventId || !cleanSourceId || cleanTargets.length === 0) {
    return { ok: false, error: "Pilih minimal 1 jenjang tujuan." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const [sourceRules, validTargets, existingTargetRules, rubricModule] =
      await Promise.all([
        prisma.awardRule.findMany({
          where: { eventId: cleanEventId, categoryId: cleanSourceId },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.category.findMany({
          where: { eventId: cleanEventId, id: { in: cleanTargets } },
          select: { id: true },
        }),
        prisma.awardRule.findMany({
          where: { eventId: cleanEventId, categoryId: { in: cleanTargets } },
          select: { categoryId: true, name: true },
        }),
        prisma.eventModule.findFirst({
          where: { eventId: cleanEventId, module: { slug: "rubric" } },
          select: { config: true },
        }),
      ]);

    if (sourceRules.length === 0) {
      return {
        ok: false,
        error: "Tidak ada aturan juara untuk diduplikasi dari jenjang ini.",
      };
    }

    if (validTargets.length === 0) {
      return { ok: false, error: "Jenjang tujuan tidak ditemukan." };
    }

    // Build sectionId -> title for source, and title -> sectionId per target
    const eventRubric = rubricModule
      ? parseEventRubricConfig(rubricModule.config)
      : null;
    const sourceSectionTitleMap = new Map<string, string>();
    if (eventRubric?.byCategory[cleanSourceId]) {
      for (const sec of eventRubric.byCategory[cleanSourceId].sections) {
        sourceSectionTitleMap.set(sec.id, sec.title.trim().toLowerCase());
      }
    }

    const existingNamesByCat = new Map<string, Set<string>>();
    for (const r of existingTargetRules) {
      const set = existingNamesByCat.get(r.categoryId) ?? new Set<string>();
      set.add(r.name.trim().toLowerCase());
      existingNamesByCat.set(r.categoryId, set);
    }

    let unmatchedCriteriaCount = 0;
    const toCreate: {
      eventId: string;
      categoryId: string;
      name: string;
      sourceType: string;
      criteriaIds: Prisma.InputJsonValue | typeof Prisma.DbNull;
      rankStart: number;
      rankEnd: number;
      sortOrder: number;
    }[] = [];

    for (const target of validTargets) {
      const existingNames = existingNamesByCat.get(target.id) ?? new Set<string>();
      const targetTitleToId = new Map<string, string>();
      if (eventRubric?.byCategory[target.id]) {
        for (const sec of eventRubric.byCategory[target.id].sections) {
          targetTitleToId.set(sec.title.trim().toLowerCase(), sec.id);
        }
      }

      for (const rule of sourceRules) {
        const key = rule.name.trim().toLowerCase();
        if (existingNames.has(key)) continue;

        let mappedCriteriaIds: string[] = [];
        if (rule.sourceType === "CRITERIA" || rule.sourceType === "CRITERIA_FINAL") {
          const srcIds = parseCriteriaIds(rule.criteriaIds);
          mappedCriteriaIds = srcIds
            .map((id) => {
              const title = sourceSectionTitleMap.get(id);
              return title ? targetTitleToId.get(title) : undefined;
            })
            .filter((id): id is string => Boolean(id));

          if (mappedCriteriaIds.length === 0) {
            unmatchedCriteriaCount += 1;
          }
        }

        toCreate.push({
          eventId: cleanEventId,
          categoryId: target.id,
          name: rule.name,
          sourceType: rule.sourceType,
          criteriaIds:
            mappedCriteriaIds.length > 0
              ? (mappedCriteriaIds as unknown as Prisma.InputJsonValue)
              : Prisma.DbNull,
          rankStart: rule.rankStart,
          rankEnd: rule.rankEnd,
          sortOrder: rule.sortOrder,
        });
      }
    }

    if (toCreate.length > 0) {
      await prisma.awardRule.createMany({ data: toCreate });
    }

    revalidateAwardPaths(cleanEventId);
    return {
      ok: true,
      copiedCount: toCreate.length,
      targetCount: validTargets.length,
      unmatchedCriteriaCount,
    };
  } catch (error) {
    console.error("copyAwardRulesToCategoriesAction error:", error);
    return {
      ok: false,
      error: "Gagal menduplikasi aturan juara ke jenjang lain.",
    };
  }
}
