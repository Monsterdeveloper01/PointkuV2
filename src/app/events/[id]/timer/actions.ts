"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import { isDemoEventId, isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  calculateTimerPenalty,
  normalizeTimerConfig,
  parseTimerSegments,
  type TimerSegmentUsage,
} from "@/modules/rubric/timer";

async function assertTimerOwner(eventId: string) {
  const user = await getCurrentUser();
  if (!user || isDemoUserEmail(user.email) || isDemoEventId(eventId)) return null;
  const event = await prisma.event.findFirst({
    where: { id: eventId, OR: [{ userId: user.id }, { userId: null }] },
    select: { id: true, status: true, paymentStatus: true },
  });
  if (!event || !isEventPaymentUnlocked(event)) return null;
  return user;
}

export async function saveTimerConfigAction(
  eventId: string,
  input: {
    categoryId: string;
    mode: string;
    maxTotalSeconds: number;
    allowCarryOver: boolean;
    segments: unknown;
    gracePeriodSeconds: number;
    penaltyUnit: string;
    penaltyUnitValue: number;
    penaltyPoints: number;
    roundingMode: string;
    maxPenaltyPoints: number | null;
  }
): Promise<ActionResult> {
  const user = await assertTimerOwner(eventId.trim());
  if (!user) {
    return { ok: false, error: "Akses ditolak atau event belum aktif." };
  }

  const categoryId = input.categoryId.trim();
  if (!categoryId) {
    return { ok: false, error: "Jenjang tidak valid." };
  }

  const category = await prisma.category.findFirst({
    where: { id: categoryId, eventId: eventId.trim() },
    select: { id: true },
  });
  if (!category) {
    return { ok: false, error: "Jenjang tidak ditemukan pada event ini." };
  }

  const mode = input.mode === "SEGMENTED" ? "SEGMENTED" : "GLOBAL";
  const segments = mode === "SEGMENTED" ? parseTimerSegments(input.segments) : [];
  if (mode === "SEGMENTED" && segments.length === 0) {
    return {
      ok: false,
      error: "Tambahkan minimal 1 segmen waktu untuk mode Segmen.",
    };
  }

  const maxTotalSeconds =
    mode === "SEGMENTED"
      ? segments.reduce((sum, s) => sum + s.durationSeconds, 0)
      : Math.max(10, Math.floor(Number(input.maxTotalSeconds) || 720));

  const penaltyUnit =
    input.penaltyUnit === "SECOND"
      ? "SECOND"
      : input.penaltyUnit === "CUSTOM_SECONDS"
        ? "CUSTOM_SECONDS"
        : "MINUTE";
  const roundingMode = input.roundingMode === "FLOOR" ? "FLOOR" : "CEIL";
  const penaltyUnitValue =
    penaltyUnit === "CUSTOM_SECONDS"
      ? Math.max(1, Math.floor(Number(input.penaltyUnitValue) || 10))
      : 1;
  const penaltyPoints = Math.max(0, Number(input.penaltyPoints) || 0);
  const gracePeriodSeconds = Math.max(
    0,
    Math.floor(Number(input.gracePeriodSeconds) || 0)
  );
  const maxPenaltyPoints =
    input.maxPenaltyPoints !== null && Number(input.maxPenaltyPoints) > 0
      ? Number(input.maxPenaltyPoints)
      : null;

  try {
    await prisma.timerConfig.upsert({
      where: {
        eventId_categoryId: {
          eventId: eventId.trim(),
          categoryId,
        },
      },
      create: {
        eventId: eventId.trim(),
        categoryId,
        mode,
        maxTotalSeconds,
        allowCarryOver: Boolean(input.allowCarryOver),
        segments: segments as unknown as Prisma.InputJsonValue,
        gracePeriodSeconds,
        penaltyUnit,
        penaltyUnitValue,
        penaltyPoints,
        roundingMode,
        maxPenaltyPoints,
      },
      update: {
        mode,
        maxTotalSeconds,
        allowCarryOver: Boolean(input.allowCarryOver),
        segments: segments as unknown as Prisma.InputJsonValue,
        gracePeriodSeconds,
        penaltyUnit,
        penaltyUnitValue,
        penaltyPoints,
        roundingMode,
        maxPenaltyPoints,
      },
    });

    revalidatePath(`/events/${eventId.trim()}/timer`);
    revalidatePath("/juri");
    return { ok: true };
  } catch (error) {
    console.error("saveTimerConfigAction error:", error);
    return { ok: false, error: "Gagal menyimpan aturan waktu." };
  }
}

export async function copyTimerConfigToCategoriesAction(
  eventId: string,
  targetCategoryIds: string[],
  input: {
    mode: string;
    maxTotalSeconds: number;
    allowCarryOver: boolean;
    segments: unknown;
    gracePeriodSeconds: number;
    penaltyUnit: string;
    penaltyUnitValue: number;
    penaltyPoints: number;
    roundingMode: string;
    maxPenaltyPoints: number | null;
  }
): Promise<ActionResult<{ copiedCount: number }>> {
  const cleanEventId = eventId.trim();
  const user = await assertTimerOwner(cleanEventId);
  if (!user) {
    return { ok: false, error: "Akses ditolak atau event belum aktif." };
  }

  const uniqueTargets = Array.from(
    new Set(targetCategoryIds.map((id) => id.trim()).filter(Boolean))
  );
  if (uniqueTargets.length === 0) {
    return { ok: false, error: "Pilih minimal 1 jenjang tujuan." };
  }

  const validTargets = await prisma.category.findMany({
    where: {
      id: { in: uniqueTargets },
      eventId: cleanEventId,
      format: { not: "BRACKET" },
    },
    select: { id: true },
  });
  if (validTargets.length === 0) {
    return { ok: false, error: "Jenjang tujuan tidak valid." };
  }

  const mode = input.mode === "SEGMENTED" ? "SEGMENTED" : "GLOBAL";
  const segments = mode === "SEGMENTED" ? parseTimerSegments(input.segments) : [];
  if (mode === "SEGMENTED" && segments.length === 0) {
    return {
      ok: false,
      error: "Tambahkan minimal 1 segmen waktu untuk mode Segmen.",
    };
  }

  const maxTotalSeconds =
    mode === "SEGMENTED"
      ? segments.reduce((sum, s) => sum + s.durationSeconds, 0)
      : Math.max(10, Math.floor(Number(input.maxTotalSeconds) || 720));

  const penaltyUnit =
    input.penaltyUnit === "SECOND"
      ? "SECOND"
      : input.penaltyUnit === "CUSTOM_SECONDS"
        ? "CUSTOM_SECONDS"
        : "MINUTE";
  const roundingMode = input.roundingMode === "FLOOR" ? "FLOOR" : "CEIL";
  const penaltyUnitValue =
    penaltyUnit === "CUSTOM_SECONDS"
      ? Math.max(1, Math.floor(Number(input.penaltyUnitValue) || 10))
      : 1;
  const penaltyPoints = Math.max(0, Number(input.penaltyPoints) || 0);
  const gracePeriodSeconds = Math.max(
    0,
    Math.floor(Number(input.gracePeriodSeconds) || 0)
  );
  const maxPenaltyPoints =
    input.maxPenaltyPoints !== null && Number(input.maxPenaltyPoints) > 0
      ? Number(input.maxPenaltyPoints)
      : null;

  try {
    await prisma.$transaction(
      validTargets.map((t) =>
        prisma.timerConfig.upsert({
          where: {
            eventId_categoryId: {
              eventId: cleanEventId,
              categoryId: t.id,
            },
          },
          create: {
            eventId: cleanEventId,
            categoryId: t.id,
            mode,
            maxTotalSeconds,
            allowCarryOver: Boolean(input.allowCarryOver),
            segments: segments as unknown as Prisma.InputJsonValue,
            gracePeriodSeconds,
            penaltyUnit,
            penaltyUnitValue,
            penaltyPoints,
            roundingMode,
            maxPenaltyPoints,
          },
          update: {
            mode,
            maxTotalSeconds,
            allowCarryOver: Boolean(input.allowCarryOver),
            segments: segments as unknown as Prisma.InputJsonValue,
            gracePeriodSeconds,
            penaltyUnit,
            penaltyUnitValue,
            penaltyPoints,
            roundingMode,
            maxPenaltyPoints,
          },
        })
      )
    );

    revalidatePath(`/events/${cleanEventId}/timer`);
    revalidatePath("/juri");
    return { ok: true, copiedCount: validTargets.length };
  } catch (error) {
    console.error("copyTimerConfigToCategoriesAction error:", error);
    return { ok: false, error: "Gagal menyalin aturan waktu ke jenjang lain." };
  }
}

export async function recordTimerLogAction(
  eventId: string,
  input: {
    categoryId: string;
    participantId: string;
    totalActiveSeconds: number;
    segmentDurations?: TimerSegmentUsage[];
  }
): Promise<
  ActionResult<{
    timerLogId: string;
    calculatedPenalty: number;
    appliedPenaltyLogId: string | null;
  }>
> {
  const user = await assertTimerOwner(eventId.trim());
  if (!user) {
    return { ok: false, error: "Akses ditolak atau event belum aktif." };
  }

  return saveTimerAndApplyPenalty({
    eventId: eventId.trim(),
    categoryId: input.categoryId.trim(),
    participantId: input.participantId.trim(),
    recordedBy: user.name,
    judgeId: null,
    totalActiveSeconds: input.totalActiveSeconds,
    segmentDurations: input.segmentDurations,
  });
}

export async function saveTimerAndApplyPenalty({
  eventId,
  categoryId,
  participantId,
  recordedBy,
  judgeId,
  totalActiveSeconds,
  segmentDurations,
}: {
  eventId: string;
  categoryId: string;
  participantId: string;
  recordedBy: string;
  judgeId: string | null;
  totalActiveSeconds: number;
  segmentDurations?: TimerSegmentUsage[];
}): Promise<
  ActionResult<{
    timerLogId: string;
    calculatedPenalty: number;
    appliedPenaltyLogId: string | null;
  }>
> {
  try {
    const [participant, dbConfig, existingTimer] = await Promise.all([
      prisma.participant.findFirst({
        where: { id: participantId, eventId, categoryId },
        select: { id: true },
      }),
      prisma.timerConfig.findUnique({
        where: { eventId_categoryId: { eventId, categoryId } },
      }),
      prisma.timerLog.findFirst({
        where: { eventId, categoryId, participantId },
        orderBy: { createdAt: "desc" },
        select: { id: true, appliedPenaltyLogId: true },
      }),
    ]);

    if (!participant) {
      return { ok: false, error: "Peserta tidak ditemukan pada jenjang ini." };
    }

    const config = normalizeTimerConfig(categoryId, dbConfig);
    const calc = calculateTimerPenalty(
      config,
      totalActiveSeconds,
      segmentDurations
    );

    const saved = await prisma.$transaction(async (tx) => {
      let appliedPenaltyLogId: string | null = null;

      if (calc.calculatedPenalty > 0) {
        if (existingTimer?.appliedPenaltyLogId) {
          const updatedPen = await tx.penaltyLog.updateMany({
            where: { id: existingTimer.appliedPenaltyLogId, eventId },
            data: {
              label: calc.penaltyReason,
              pointsPerUnit: calc.calculatedPenalty,
              qty: 1,
              totalDeduction: calc.calculatedPenalty,
              note: "Otomatis dari Timer Lapangan",
              recordedBy,
            },
          });
          appliedPenaltyLogId =
            updatedPen.count > 0 ? existingTimer.appliedPenaltyLogId : null;
        }

        if (!appliedPenaltyLogId) {
          const createdPen = await tx.penaltyLog.create({
            data: {
              eventId,
              categoryId,
              participantId,
              label: calc.penaltyReason,
              pointsPerUnit: calc.calculatedPenalty,
              qty: 1,
              totalDeduction: calc.calculatedPenalty,
              note: "Otomatis dari Timer Lapangan",
              recordedBy,
            },
            select: { id: true },
          });
          appliedPenaltyLogId = createdPen.id;
        }
      } else if (existingTimer?.appliedPenaltyLogId) {
        // Remove previous auto-timer penalty if corrected to on-time
        await tx.penaltyLog.deleteMany({
          where: { id: existingTimer.appliedPenaltyLogId, eventId },
        });
      }

      const timerLog = existingTimer
        ? await tx.timerLog.update({
            where: { id: existingTimer.id },
            data: {
              judgeId,
              recordedBy,
              totalActiveSeconds: calc.totalActiveSeconds,
              segmentDurations: (segmentDurations ??
                []) as unknown as Prisma.InputJsonValue,
              overtimeSeconds: calc.billableOvertimeSeconds,
              calculatedPenalty: calc.calculatedPenalty,
              appliedPenaltyLogId,
            },
            select: { id: true },
          })
        : await tx.timerLog.create({
            data: {
              eventId,
              categoryId,
              participantId,
              judgeId,
              recordedBy,
              totalActiveSeconds: calc.totalActiveSeconds,
              segmentDurations: (segmentDurations ??
                []) as unknown as Prisma.InputJsonValue,
              overtimeSeconds: calc.billableOvertimeSeconds,
              calculatedPenalty: calc.calculatedPenalty,
              appliedPenaltyLogId,
            },
            select: { id: true },
          });

      return { timerLogId: timerLog.id, appliedPenaltyLogId };
    });

    revalidatePath(`/events/${eventId}/timer`);
    revalidatePath(`/events/${eventId}/penalties`);
    revalidatePath(`/events/${eventId}/leaderboard`);
    revalidatePath(`/events/${eventId}/live-recap`);
    revalidatePath(`/events/${eventId}/reports`);
    revalidatePath("/juri");

    return {
      ok: true,
      timerLogId: saved.timerLogId,
      calculatedPenalty: calc.calculatedPenalty,
      appliedPenaltyLogId: saved.appliedPenaltyLogId,
    };
  } catch (error) {
    console.error("saveTimerAndApplyPenalty error:", error);
    return {
      ok: false,
      error: "Gagal menyimpan catatan waktu & penalti.",
    };
  }
}
