"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import {
  DEMO_READ_ONLY_ERROR,
  isDemoEventId,
  isDemoUserEmail,
} from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import {
  PAYMENT_LOCKED_ERROR,
  isEventPaymentUnlocked,
} from "@/core/payments/guard";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  CategoryRubricConfig,
  RubricSection,
  RubricSubCriterion,
} from "@/modules/rubric";
import {
  parseEventRubricConfig,
  validateCategoryRubricConfig,
} from "@/modules/rubric/validation";

function makeUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function assertOwnedEventAndRubric(eventId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Silakan masuk terlebih dahulu." };
  }
  if (isDemoUserEmail(user.email) || isDemoEventId(eventId)) {
    return { ok: false as const, error: DEMO_READ_ONLY_ERROR };
  }

  const ownedEvent = await prisma.event.findFirst({
    where: {
      id: eventId,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: { id: true, status: true, paymentStatus: true },
  });
  if (!ownedEvent) {
    return {
      ok: false as const,
      error: "Akses ditolak atau event tidak ditemukan.",
    };
  }
  if (!isEventPaymentUnlocked(ownedEvent)) {
    return { ok: false as const, error: PAYMENT_LOCKED_ERROR };
  }

  const eventModule = await prisma.eventModule.findFirst({
    where: {
      eventId,
      module: { slug: "rubric" },
    },
    select: { id: true, config: true },
  });
  if (!eventModule) {
    return {
      ok: false as const,
      error: "Modul Inti Penjurian tidak aktif pada event ini.",
    };
  }

  return { ok: true as const, eventModule };
}

function cloneItemWithFreshIds(item: RubricSubCriterion): RubricSubCriterion {
  return {
    ...item,
    id: makeUid("sub"),
    ...(item.tiers
      ? {
          tiers: item.tiers.map((t) => ({
            ...t,
            id: makeUid("tier"),
            values: [...t.values],
          })),
        }
      : {}),
  };
}

function cloneSectionWithFreshIds(section: RubricSection): RubricSection {
  return {
    ...section,
    id: makeUid("sec"),
    items: section.items.map(cloneItemWithFreshIds),
  };
}

function cloneCategoryConfigWithFreshIds(
  config: CategoryRubricConfig
): CategoryRubricConfig {
  return {
    weightMode: config.weightMode,
    sections: config.sections.map(cloneSectionWithFreshIds),
  };
}

export async function saveCategoryRubricAction(
  eventId: string,
  categoryId: string,
  config: unknown
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }

  const validated = validateCategoryRubricConfig(config);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  try {
    const authCheck = await assertOwnedEventAndRubric(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const category = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!category) {
      return { ok: false, error: "Jenjang tidak ditemukan pada event ini." };
    }

    const existing = parseEventRubricConfig(authCheck.eventModule.config);
    const updatedConfig = {
      version: 2 as const,
      byCategory: {
        ...existing.byCategory,
        [cleanCategoryId]: validated.data,
      },
    };

    await prisma.eventModule.update({
      where: { id: authCheck.eventModule.id },
      data: {
        config: updatedConfig as unknown as Prisma.InputJsonValue,
      },
    });

    revalidatePath(`/events/${cleanEventId}`);
    revalidatePath(`/events/${cleanEventId}/rubric`);
    revalidatePath(`/events/${cleanEventId}/categories`);
    revalidatePath(`/events/${cleanEventId}/leaderboard`);
    revalidatePath("/juri");
    return { ok: true };
  } catch (error) {
    console.error("saveCategoryRubricAction error:", error);
    return { ok: false, error: "Gagal menyimpan konfigurasi rubrik." };
  }
}

export async function copyAllRubricToCategoriesAction(
  eventId: string,
  targetCategoryIds: string[],
  config: unknown
): Promise<ActionResult<{ copiedCount: number }>> {
  const cleanEventId = eventId.trim();
  const cleanTargets = Array.from(
    new Set(targetCategoryIds.map((id) => id.trim()).filter(Boolean))
  );
  if (!cleanEventId || cleanTargets.length === 0) {
    return { ok: false, error: "Pilih minimal 1 jenjang tujuan." };
  }

  const validated = validateCategoryRubricConfig(config);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  try {
    const authCheck = await assertOwnedEventAndRubric(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const validCategories = await prisma.category.findMany({
      where: { eventId: cleanEventId, id: { in: cleanTargets } },
      select: { id: true },
    });
    if (validCategories.length === 0) {
      return { ok: false, error: "Jenjang tujuan tidak ditemukan." };
    }

    const existing = parseEventRubricConfig(authCheck.eventModule.config);
    const nextByCategory = { ...existing.byCategory };

    for (const cat of validCategories) {
      nextByCategory[cat.id] = cloneCategoryConfigWithFreshIds(validated.data);
    }

    await prisma.eventModule.update({
      where: { id: authCheck.eventModule.id },
      data: {
        config: {
          version: 2,
          byCategory: nextByCategory,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    revalidatePath(`/events/${cleanEventId}`);
    revalidatePath(`/events/${cleanEventId}/rubric`);
    revalidatePath(`/events/${cleanEventId}/categories`);
    revalidatePath(`/events/${cleanEventId}/leaderboard`);
    revalidatePath("/juri");
    return { ok: true, copiedCount: validCategories.length };
  } catch (error) {
    console.error("copyAllRubricToCategoriesAction error:", error);
    return {
      ok: false,
      error: "Gagal menduplikasi rubrik ke jenjang lain.",
    };
  }
}
