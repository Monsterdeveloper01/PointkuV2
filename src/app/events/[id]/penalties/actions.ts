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
import { prisma } from "@/lib/prisma";
import {
  validatePenaltyLogInput,
  validatePenaltyRuleInput,
} from "@/modules/rubric/penalty";

async function assertOwnerWithRubric(eventId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false as const, error: "Silakan masuk terlebih dahulu." };
  }
  if (isDemoUserEmail(user.email) || isDemoEventId(eventId)) {
    return { ok: false as const, error: DEMO_READ_ONLY_ERROR };
  }

  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      modules: {
        where: { module: { slug: "rubric" } },
        select: { id: true },
      },
    },
  });

  if (!event) {
    return { ok: false as const, error: "Akses ditolak atau event tidak ditemukan." };
  }

  if (!isEventPaymentUnlocked(event)) {
    return { ok: false as const, error: PAYMENT_LOCKED_ERROR };
  }

  if (event.modules.length === 0) {
    return {
      ok: false as const,
      error: "Fitur penalti hanya tersedia jika Modul Inti Penjurian aktif.",
    };
  }

  return { ok: true as const, user };
}

function revalidatePenaltyPaths(eventId: string) {
  revalidatePath(`/events/${eventId}`);
  revalidatePath(`/events/${eventId}/penalties`);
  revalidatePath(`/events/${eventId}/leaderboard`);
  revalidatePath(`/events/${eventId}/reports`);
  revalidatePath("/juri");
}

// ---------------------------------------------------------------------------
// PenaltyRule (Master Preset Pelanggaran per Jenjang)
// ---------------------------------------------------------------------------

export async function addPenaltyRuleAction(
  eventId: string,
  categoryId: string,
  input: {
    name: string;
    pointsPerUnit: unknown;
    unitLabel?: string;
  }
): Promise<ActionResult<{ ruleId: string }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "Event atau jenjang tidak valid." };
  }

  const validated = validatePenaltyRuleInput(input);
  if (!validated.ok) return validated;

  try {
    const auth = await assertOwnerWithRubric(cleanEventId);
    if (!auth.ok) return auth;

    const category = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!category) {
      return { ok: false, error: "Jenjang tidak ditemukan pada event ini." };
    }

    const created = await prisma.penaltyRule.create({
      data: {
        eventId: cleanEventId,
        categoryId: cleanCategoryId,
        name: validated.data.name,
        pointsPerUnit: validated.data.pointsPerUnit,
        unitLabel: validated.data.unitLabel,
      },
      select: { id: true },
    });

    revalidatePenaltyPaths(cleanEventId);
    return { ok: true, ruleId: created.id };
  } catch (error) {
    console.error("addPenaltyRuleAction error:", error);
    return { ok: false, error: "Gagal menambahkan preset pelanggaran." };
  }
}

export async function updatePenaltyRuleAction(
  eventId: string,
  ruleId: string,
  input: {
    name: string;
    pointsPerUnit: unknown;
    unitLabel?: string;
  }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanRuleId = ruleId.trim();
  if (!cleanEventId || !cleanRuleId) {
    return { ok: false, error: "Parameter preset tidak valid." };
  }

  const validated = validatePenaltyRuleInput(input);
  if (!validated.ok) return validated;

  try {
    const auth = await assertOwnerWithRubric(cleanEventId);
    if (!auth.ok) return auth;

    const existing = await prisma.penaltyRule.findFirst({
      where: { id: cleanRuleId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, error: "Preset pelanggaran tidak ditemukan." };
    }

    await prisma.penaltyRule.update({
      where: { id: cleanRuleId },
      data: {
        name: validated.data.name,
        pointsPerUnit: validated.data.pointsPerUnit,
        unitLabel: validated.data.unitLabel,
      },
    });

    revalidatePenaltyPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("updatePenaltyRuleAction error:", error);
    return { ok: false, error: "Gagal memperbarui preset pelanggaran." };
  }
}

export async function deletePenaltyRuleAction(
  eventId: string,
  ruleId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanRuleId = ruleId.trim();
  if (!cleanEventId || !cleanRuleId) {
    return { ok: false, error: "Parameter preset tidak valid." };
  }

  try {
    const auth = await assertOwnerWithRubric(cleanEventId);
    if (!auth.ok) return auth;

    const deleted = await prisma.penaltyRule.deleteMany({
      where: { id: cleanRuleId, eventId: cleanEventId },
    });
    if (deleted.count === 0) {
      return { ok: false, error: "Preset pelanggaran tidak ditemukan." };
    }

    revalidatePenaltyPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deletePenaltyRuleAction error:", error);
    return { ok: false, error: "Gagal menghapus preset pelanggaran." };
  }
}

// ---------------------------------------------------------------------------
// PenaltyLog (Input & Hapus Pengurangan Aktual)
// ---------------------------------------------------------------------------

export async function addPenaltyLogAction(
  eventId: string,
  input: {
    categoryId: string;
    participantId: string;
    ruleId?: string | null;
    label?: string;
    pointsPerUnit?: unknown;
    qty: unknown;
    note?: string;
  }
): Promise<ActionResult<{ logId: string; totalDeduction: number }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = input.categoryId.trim();
  const cleanParticipantId = input.participantId.trim();
  const cleanRuleId = input.ruleId?.trim() || null;

  if (!cleanEventId || !cleanCategoryId || !cleanParticipantId) {
    return { ok: false, error: "Event, jenjang, dan peserta wajib dipilih." };
  }

  try {
    const auth = await assertOwnerWithRubric(cleanEventId);
    if (!auth.ok) return auth;

    const participant = await prisma.participant.findFirst({
      where: {
        id: cleanParticipantId,
        eventId: cleanEventId,
        categoryId: cleanCategoryId,
      },
      select: { id: true },
    });
    if (!participant) {
      return { ok: false, error: "Peserta tidak ditemukan pada jenjang ini." };
    }

    let label = input.label ?? "";
    let pointsPerUnit = input.pointsPerUnit;
    let isManual = true;

    if (cleanRuleId) {
      const rule = await prisma.penaltyRule.findFirst({
        where: {
          id: cleanRuleId,
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
        },
        select: { id: true, name: true, pointsPerUnit: true },
      });
      if (!rule) {
        return {
          ok: false,
          error: "Preset pelanggaran tidak ditemukan pada jenjang ini.",
        };
      }
      label = rule.name;
      pointsPerUnit = rule.pointsPerUnit;
      isManual = false;
    }

    const validated = validatePenaltyLogInput({
      isManual,
      label,
      pointsPerUnit,
      qty: input.qty,
      note: input.note,
    });
    if (!validated.ok) return validated;

    const created = await prisma.penaltyLog.create({
      data: {
        eventId: cleanEventId,
        categoryId: cleanCategoryId,
        participantId: cleanParticipantId,
        ruleId: cleanRuleId,
        label: validated.data.label,
        pointsPerUnit: validated.data.pointsPerUnit,
        qty: validated.data.qty,
        totalDeduction: validated.data.totalDeduction,
        note: validated.data.note,
        recordedBy: auth.user.name || "Panitia",
      },
      select: { id: true, totalDeduction: true },
    });

    revalidatePenaltyPaths(cleanEventId);
    return {
      ok: true,
      logId: created.id,
      totalDeduction: created.totalDeduction,
    };
  } catch (error) {
    console.error("addPenaltyLogAction error:", error);
    return { ok: false, error: "Gagal mencatat pengurangan nilai." };
  }
}

export async function deletePenaltyLogAction(
  eventId: string,
  logId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanLogId = logId.trim();
  if (!cleanEventId || !cleanLogId) {
    return { ok: false, error: "Parameter riwayat penalti tidak valid." };
  }

  try {
    const auth = await assertOwnerWithRubric(cleanEventId);
    if (!auth.ok) return auth;

    const deleted = await prisma.penaltyLog.deleteMany({
      where: { id: cleanLogId, eventId: cleanEventId },
    });
    if (deleted.count === 0) {
      return { ok: false, error: "Catatan penalti tidak ditemukan." };
    }

    revalidatePenaltyPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deletePenaltyLogAction error:", error);
    return { ok: false, error: "Gagal menghapus catatan penalti." };
  }
}

export async function copyPenaltyRulesToCategoriesAction(
  eventId: string,
  sourceCategoryId: string,
  targetCategoryIds: string[]
): Promise<ActionResult<{ copiedCount: number; targetCount: number }>> {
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
    const auth = await assertOwnerWithRubric(cleanEventId);
    if (!auth.ok) return auth;

    const [sourceRules, validTargets, existingTargetRules] = await Promise.all([
      prisma.penaltyRule.findMany({
        where: { eventId: cleanEventId, categoryId: cleanSourceId },
        orderBy: { createdAt: "asc" },
      }),
      prisma.category.findMany({
        where: { eventId: cleanEventId, id: { in: cleanTargets } },
        select: { id: true },
      }),
      prisma.penaltyRule.findMany({
        where: { eventId: cleanEventId, categoryId: { in: cleanTargets } },
        select: { categoryId: true, name: true },
      }),
    ]);

    if (sourceRules.length === 0) {
      return {
        ok: false,
        error: "Tidak ada preset pelanggaran untuk disalin dari jenjang ini.",
      };
    }

    if (validTargets.length === 0) {
      return { ok: false, error: "Jenjang tujuan tidak ditemukan." };
    }

    const existingNamesByCat = new Map<string, Set<string>>();
    for (const r of existingTargetRules) {
      const set = existingNamesByCat.get(r.categoryId) ?? new Set<string>();
      set.add(r.name.trim().toLowerCase());
      existingNamesByCat.set(r.categoryId, set);
    }

    const toCreate: {
      eventId: string;
      categoryId: string;
      name: string;
      pointsPerUnit: number;
      unitLabel: string;
    }[] = [];

    for (const target of validTargets) {
      const existingNames = existingNamesByCat.get(target.id) ?? new Set<string>();
      for (const rule of sourceRules) {
        const key = rule.name.trim().toLowerCase();
        if (existingNames.has(key)) continue;
        toCreate.push({
          eventId: cleanEventId,
          categoryId: target.id,
          name: rule.name,
          pointsPerUnit: rule.pointsPerUnit,
          unitLabel: rule.unitLabel,
        });
      }
    }

    if (toCreate.length > 0) {
      await prisma.penaltyRule.createMany({ data: toCreate });
    }

    revalidatePenaltyPaths(cleanEventId);
    return {
      ok: true,
      copiedCount: toCreate.length,
      targetCount: validTargets.length,
    };
  } catch (error) {
    console.error("copyPenaltyRulesToCategoriesAction error:", error);
    return {
      ok: false,
      error: "Gagal menduplikasi preset pelanggaran ke jenjang lain.",
    };
  }
}
