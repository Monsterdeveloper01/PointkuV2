"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import { getCurrentUser } from "@/core/auth/session";
import { calculateCartTotal } from "@/core/cart";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_BRACKET_CONFIG } from "@/modules/bracket";
import { DEFAULT_LEADERBOARD_CONFIG } from "@/modules/leaderboard";
import { DEFAULT_EVENT_RUBRIC_CONFIG } from "@/modules/rubric";

function getDefaultModuleConfig(slug: string): Prisma.InputJsonValue {
  if (slug === "rubric") {
    return DEFAULT_EVENT_RUBRIC_CONFIG as unknown as Prisma.InputJsonValue;
  }
  if (slug === "leaderboard") {
    return DEFAULT_LEADERBOARD_CONFIG as unknown as Prisma.InputJsonValue;
  }
  if (slug === "bracket") {
    return DEFAULT_BRACKET_CONFIG as unknown as Prisma.InputJsonValue;
  }
  return {};
}

export async function addEventModulesAction(
  eventId: string,
  moduleIds: string[]
): Promise<ActionResult<{ addedCount: number; addedTotal: number }>> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Silakan masuk terlebih dahulu." };
  }

  const cleanEventId = eventId.trim();
  const uniqueModuleIds = Array.from(
    new Set(moduleIds.map((id) => id.trim()).filter(Boolean))
  );

  if (!cleanEventId || uniqueModuleIds.length === 0) {
    return { ok: false, error: "Pilih minimal 1 modul tambahan." };
  }

  try {
    const ownedEvent = await prisma.event.findFirst({
      where: {
        id: cleanEventId,
        OR: [{ userId: user.id }, { userId: null }],
      },
      select: { id: true },
    });

    if (!ownedEvent) {
      return {
        ok: false,
        error: "Akses ditolak atau event tidak ditemukan.",
      };
    }

    const candidateModules = await prisma.module.findMany({
      where: {
        id: { in: uniqueModuleIds },
        isActive: true,
        comingSoon: false,
      },
      select: { id: true, slug: true, price: true },
    });

    if (candidateModules.length === 0) {
      return {
        ok: false,
        error: "Modul tambahan yang dipilih tidak tersedia.",
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.eventModule.findMany({
        where: { eventId: cleanEventId },
        select: { moduleId: true },
      });
      const existingSet = new Set(existing.map((item) => item.moduleId));

      const toAdd = candidateModules.filter((mod) => !existingSet.has(mod.id));
      if (toAdd.length === 0) {
        return { addedCount: 0, addedTotal: 0 };
      }

      await tx.eventModule.createMany({
        data: toAdd.map((mod) => ({
          eventId: cleanEventId,
          moduleId: mod.id,
          config: getDefaultModuleConfig(mod.slug),
        })),
        skipDuplicates: true,
      });

      const addedTotal = calculateCartTotal(toAdd);

      // Increment totalPrice without touching status or judgePin
      await tx.event.update({
        where: { id: cleanEventId },
        data: {
          totalPrice: { increment: addedTotal },
        },
      });

      return { addedCount: toAdd.length, addedTotal };
    });

    if (result.addedCount === 0) {
      return {
        ok: false,
        error: "Semua modul yang dipilih sudah aktif pada event ini.",
      };
    }

    revalidatePath(`/events/${cleanEventId}`);
    revalidatePath(`/events/${cleanEventId}/modules/add`);
    revalidatePath(`/events/${cleanEventId}/bracket`);
    revalidatePath(`/events/${cleanEventId}/bracket/view`);
    revalidatePath(`/events/${cleanEventId}/rubric`);
    revalidatePath(`/events/${cleanEventId}/leaderboard`);
    revalidatePath(`/events/${cleanEventId}/leaderboard-settings`);
    revalidatePath("/dashboard");
    revalidatePath("/juri");

    return { ok: true, ...result };
  } catch (error) {
    console.error("addEventModulesAction error:", error);
    return { ok: false, error: "Gagal mengaktifkan modul tambahan." };
  }
}
