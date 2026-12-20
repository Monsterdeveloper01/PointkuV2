"use server";

import { revalidatePath } from "next/cache";
import { isDemoEventId, isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import {
  validateCategoryInput,
  validateJudgeInput,
  validateParticipantInput,
} from "@/core/events/validation";
import { parseCriteriaAssignments } from "@/core/judge-auth";
import { generateRecapToken } from "@/core/participants/recap-token";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeTournamentFormat } from "@/modules/bracket/group-stage";
import { buildLeaderboardConfig } from "@/modules/leaderboard/visibility";
import { parseEventRubricConfig } from "@/modules/rubric/validation";
import type { ActionResult } from "../actions";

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

function revalidateEventPaths(eventId: string) {
  revalidatePath(`/events/${eventId}`);
  revalidatePath(`/events/${eventId}/categories`);
  revalidatePath(`/events/${eventId}/rubric`);
  revalidatePath(`/events/${eventId}/penalties`);
  revalidatePath(`/events/${eventId}/bracket`);
  revalidatePath(`/events/${eventId}/awards`);
  revalidatePath(`/events/${eventId}/reports`);
  revalidatePath(`/events/${eventId}/leaderboard`);
  revalidatePath("/leaderboard");
  revalidatePath("/juri");
}

// ---------------------------------------------------------------------------
// Category (Jenjang / Divisi) CRUD
// ---------------------------------------------------------------------------

export async function addCategoryAction(
  eventId: string,
  input: { name: string; format?: string; tournamentFormat?: string }
): Promise<ActionResult<{ categoryId: string }>> {
  const cleanEventId = eventId.trim();
  if (!cleanEventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  const validated = validateCategoryInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const format = input.format === "BRACKET" ? "BRACKET" : "RUBRIC";
  const tournamentFormat =
    format === "BRACKET"
      ? normalizeTournamentFormat(input.tournamentFormat)
      : "KNOCKOUT";

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const created = await prisma.category.create({
      data: {
        eventId: cleanEventId,
        name: validated.data.name,
        format,
        tournamentFormat,
      },
      select: { id: true },
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true, categoryId: created.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        error: `Jenjang "${validated.data.name}" sudah ada pada event ini.`,
      };
    }
    console.error("addCategoryAction error:", error);
    return { ok: false, error: "Gagal menambahkan jenjang." };
  }
}

export async function updateCategoryFormatAction(
  eventId: string,
  categoryId: string,
  format: string,
  tournamentFormat?: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  const cleanFormat = format === "BRACKET" ? "BRACKET" : "RUBRIC";

  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "Parameter jenjang tidak valid." };
  }

  const data: { format: string; tournamentFormat?: string } = {
    format: cleanFormat,
  };
  if (cleanFormat === "BRACKET" && tournamentFormat !== undefined) {
    data.tournamentFormat = normalizeTournamentFormat(tournamentFormat);
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const updated = await prisma.category.updateMany({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      data,
    });

    if (updated.count === 0) {
      return { ok: false, error: "Jenjang tidak ditemukan." };
    }

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("updateCategoryFormatAction error:", error);
    return { ok: false, error: "Gagal mengubah format lomba jenjang." };
  }
}

export async function updateCategoryAction(
  eventId: string,
  categoryId: string,
  input: { name: string; format?: string; tournamentFormat?: string }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "Parameter jenjang tidak valid." };
  }

  const validated = validateCategoryInput(input);
  if (!validated.ok) return validated;

  const format = input.format === "BRACKET" ? "BRACKET" : "RUBRIC";
  const data: { name: string; format: string; tournamentFormat?: string } = {
    name: validated.data.name,
    format,
  };
  if (format === "BRACKET" && input.tournamentFormat !== undefined) {
    data.tournamentFormat = normalizeTournamentFormat(input.tournamentFormat);
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const existing = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!existing) {
      return { ok: false, error: "Jenjang tidak ditemukan." };
    }

    await prisma.category.update({
      where: { id: cleanCategoryId },
      data,
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        error: `Jenjang "${validated.data.name}" sudah ada pada event ini.`,
      };
    }
    console.error("updateCategoryAction error:", error);
    return { ok: false, error: "Gagal memperbarui jenjang." };
  }
}

export async function deleteCategoryAction(
  eventId: string,
  categoryId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "Parameter hapus jenjang tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const category = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: {
        id: true,
        name: true,
        _count: { select: { participants: true } },
      },
    });

    if (!category) {
      return { ok: false, error: "Jenjang tidak ditemukan." };
    }

    if (category._count.participants > 0) {
      return {
        ok: false,
        error: `Jenjang "${category.name}" masih memiliki ${category._count.participants} peserta. Hapus atau pindahkan peserta terlebih dahulu.`,
      };
    }

    // Remove this category from judges' explicit restrictions and rubric JSONB
    const [judges, rubricModule] = await Promise.all([
      prisma.judge.findMany({
        where: {
          eventId: cleanEventId,
          categoryIds: { has: cleanCategoryId },
        },
        select: { id: true, categoryIds: true },
      }),
      prisma.eventModule.findFirst({
        where: { eventId: cleanEventId, module: { slug: "rubric" } },
        select: { id: true, config: true },
      }),
    ]);

    await prisma.$transaction(async (tx) => {
      for (const judge of judges) {
        await tx.judge.update({
          where: { id: judge.id },
          data: {
            categoryIds: judge.categoryIds.filter((id) => id !== cleanCategoryId),
          },
        });
      }

      if (rubricModule) {
        const parsed = parseEventRubricConfig(rubricModule.config);
        if (cleanCategoryId in parsed.byCategory) {
          const nextByCategory = { ...parsed.byCategory };
          delete nextByCategory[cleanCategoryId];
          await tx.eventModule.update({
            where: { id: rubricModule.id },
            data: {
              config: {
                version: 2,
                byCategory: nextByCategory,
              } as unknown as Prisma.InputJsonValue,
            },
          });
        }
      }

      await tx.category.delete({ where: { id: cleanCategoryId } });
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deleteCategoryAction error:", error);
    return { ok: false, error: "Gagal menghapus jenjang." };
  }
}

// ---------------------------------------------------------------------------
// Master Juri CRUD
// ---------------------------------------------------------------------------

export async function addJudgeAction(
  eventId: string,
  input: {
    name: string;
    categoryIds: string[];
    criteriaAssignments?: Record<string, string[]>;
    canManagePenalty?: boolean;
    canManageBracket?: boolean;
    canManageTimer?: boolean;
    canScanTickets?: boolean;
  }
): Promise<ActionResult<{ judgeId: string }>> {
  const cleanEventId = eventId.trim();
  if (!cleanEventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  const validated = validateJudgeInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const cleanedAssignments = parseCriteriaAssignments(input.criteriaAssignments);

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    if (validated.data.categoryIds.length > 0) {
      const validCats = await prisma.category.findMany({
        where: {
          eventId: cleanEventId,
          id: { in: validated.data.categoryIds },
        },
        select: { id: true },
      });
      if (validCats.length !== validated.data.categoryIds.length) {
        return {
          ok: false,
          error: "Sebagian jenjang yang dipilih tidak valid untuk event ini.",
        };
      }
    }

    const created = await prisma.judge.create({
      data: {
        eventId: cleanEventId,
        name: validated.data.name,
        categoryIds: validated.data.categoryIds,
        canManagePenalty: Boolean(input.canManagePenalty),
        canManageBracket: Boolean(input.canManageBracket),
        canManageTimer: Boolean(input.canManageTimer),
        canScanTickets: Boolean(input.canScanTickets),
        criteriaAssignments:
          Object.keys(cleanedAssignments).length > 0
            ? (cleanedAssignments as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
      },
      select: { id: true },
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true, judgeId: created.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        error: `Juri "${validated.data.name}" sudah terdaftar di Master Juri event ini.`,
      };
    }
    console.error("addJudgeAction error:", error);
    return { ok: false, error: "Gagal menambahkan juri." };
  }
}

export async function updateJudgeCategoriesAction(
  eventId: string,
  judgeId: string,
  categoryIds: string[],
  criteriaAssignments?: Record<string, string[]>,
  canManagePenalty?: boolean,
  canManageBracket?: boolean,
  canManageTimer?: boolean,
  canScanTickets?: boolean
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanJudgeId = judgeId.trim();
  if (!cleanEventId || !cleanJudgeId) {
    return { ok: false, error: "Parameter juri tidak valid." };
  }

  const uniqueIds = Array.from(
    new Set(categoryIds.map((id) => id.trim()).filter(Boolean))
  );
  const cleanedAssignments = parseCriteriaAssignments(criteriaAssignments);

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    if (uniqueIds.length > 0) {
      const validCats = await prisma.category.findMany({
        where: { eventId: cleanEventId, id: { in: uniqueIds } },
        select: { id: true },
      });
      if (validCats.length !== uniqueIds.length) {
        return {
          ok: false,
          error: "Sebagian jenjang tidak ditemukan pada event ini.",
        };
      }
    }

    const updated = await prisma.judge.updateMany({
      where: { id: cleanJudgeId, eventId: cleanEventId },
      data: {
        categoryIds: uniqueIds,
        ...(typeof canManagePenalty === "boolean"
          ? { canManagePenalty }
          : {}),
        ...(typeof canManageBracket === "boolean"
          ? { canManageBracket }
          : {}),
        ...(typeof canManageTimer === "boolean" ? { canManageTimer } : {}),
        ...(typeof canScanTickets === "boolean" ? { canScanTickets } : {}),
        criteriaAssignments:
          Object.keys(cleanedAssignments).length > 0
            ? (cleanedAssignments as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
      },
    });

    if (updated.count === 0) {
      return { ok: false, error: "Data juri tidak ditemukan." };
    }

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("updateJudgeCategoriesAction error:", error);
    return { ok: false, error: "Gagal memperbarui akses jenjang juri." };
  }
}

export async function deleteJudgeAction(
  eventId: string,
  judgeId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanJudgeId = judgeId.trim();
  if (!cleanEventId || !cleanJudgeId) {
    return { ok: false, error: "Parameter hapus juri tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const deleted = await prisma.judge.deleteMany({
      where: { id: cleanJudgeId, eventId: cleanEventId },
    });

    if (deleted.count === 0) {
      return { ok: false, error: "Data juri tidak ditemukan." };
    }

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deleteJudgeAction error:", error);
    return { ok: false, error: "Gagal menghapus juri." };
  }
}

// ---------------------------------------------------------------------------
// Participant CRUD (linked to Category)
// ---------------------------------------------------------------------------

export async function addParticipantAction(
  eventId: string,
  input: { name: string; code: string; categoryId: string }
): Promise<ActionResult<{ participantId: string }>> {
  const cleanEventId = eventId.trim();
  if (!cleanEventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  const validated = validateParticipantInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const category = await prisma.category.findFirst({
      where: { id: validated.data.categoryId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!category) {
      return {
        ok: false,
        error: "Jenjang yang dipilih tidak ditemukan pada event ini.",
      };
    }

    const created = await prisma.participant.create({
      data: {
        eventId: cleanEventId,
        categoryId: category.id,
        name: validated.data.name,
        code: validated.data.code,
        recapToken: generateRecapToken(),
      },
      select: { id: true },
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true, participantId: created.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        error: "Kode peserta sudah digunakan di event ini.",
      };
    }
    console.error("addParticipantAction error:", error);
    return { ok: false, error: "Gagal menambahkan peserta." };
  }
}

export async function deleteParticipantAction(
  eventId: string,
  participantId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanParticipantId = participantId.trim();
  if (!cleanEventId || !cleanParticipantId) {
    return { ok: false, error: "Parameter hapus peserta tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const deleted = await prisma.participant.deleteMany({
      where: {
        id: cleanParticipantId,
        eventId: cleanEventId,
      },
    });

    if (deleted.count === 0) {
      return { ok: false, error: "Peserta tidak ditemukan." };
    }

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deleteParticipantAction error:", error);
    return { ok: false, error: "Gagal menghapus peserta." };
  }
}

// ---------------------------------------------------------------------------
// Leaderboard Public Visibility Settings
// ---------------------------------------------------------------------------

export async function updateLeaderboardVisibilityAction(
  eventId: string,
  input: { isPublic: boolean; publishAt?: string | null }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  if (!cleanEventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  let normalizedPublishAt: string | null = null;
  if (input.isPublic && input.publishAt && input.publishAt.trim()) {
    const parsed = new Date(input.publishAt.trim());
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Format jadwal buka tidak valid." };
    }
    normalizedPublishAt = parsed.toISOString();
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const leaderboardModule = await prisma.eventModule.findFirst({
      where: {
        eventId: cleanEventId,
        module: { slug: "leaderboard" },
      },
      select: { id: true, config: true },
    });

    if (!leaderboardModule) {
      return {
        ok: false,
        error: "Modul Live Leaderboard tidak aktif pada event ini.",
      };
    }

    const nextConfig = buildLeaderboardConfig(leaderboardModule.config, {
      isPublic: Boolean(input.isPublic),
      publishAt: normalizedPublishAt,
    });

    await prisma.eventModule.update({
      where: { id: leaderboardModule.id },
      data: {
        config: nextConfig as unknown as Prisma.InputJsonValue,
      },
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("updateLeaderboardVisibilityAction error:", error);
    return {
      ok: false,
      error: "Gagal memperbarui pengaturan visibilitas leaderboard.",
    };
  }
}

// ---------------------------------------------------------------------------
// Private Participant Recap Links (Free Core Capability URLs)
// ---------------------------------------------------------------------------

export async function updateRecapSettingsAction(
  eventId: string,
  input: {
    isRecapLinkEnabled: boolean;
    showJudgeNamesInRecap: boolean;
    showJudgeNotesInRecap: boolean;
  }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  if (!cleanEventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    await prisma.event.update({
      where: { id: cleanEventId },
      data: {
        isRecapLinkEnabled: Boolean(input.isRecapLinkEnabled),
        showJudgeNamesInRecap: Boolean(input.showJudgeNamesInRecap),
        showJudgeNotesInRecap: Boolean(input.showJudgeNotesInRecap),
      },
    });

    revalidateEventPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("updateRecapSettingsAction error:", error);
    return {
      ok: false,
      error: "Gagal menyimpan pengaturan link rekapitulasi.",
    };
  }
}

export async function backfillParticipantRecapTokensAction(
  eventId: string
): Promise<ActionResult<{ generatedCount: number }>> {
  const cleanEventId = eventId.trim();
  if (!cleanEventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const missing = await prisma.participant.findMany({
      where: { eventId: cleanEventId, recapToken: null },
      select: { id: true },
    });

    if (missing.length === 0) {
      return { ok: true, generatedCount: 0 };
    }

    await prisma.$transaction(
      missing.map((p) =>
        prisma.participant.update({
          where: { id: p.id },
          data: { recapToken: generateRecapToken() },
        })
      )
    );

    revalidateEventPaths(cleanEventId);
    return { ok: true, generatedCount: missing.length };
  } catch (error) {
    console.error("backfillParticipantRecapTokensAction error:", error);
    return {
      ok: false,
      error: "Gagal membuat token rekapitulasi peserta.",
    };
  }
}

export async function regenerateParticipantRecapTokenAction(
  eventId: string,
  participantId: string
): Promise<ActionResult<{ token: string }>> {
  const cleanEventId = eventId.trim();
  const cleanParticipantId = participantId.trim();
  if (!cleanEventId || !cleanParticipantId) {
    return { ok: false, error: "Parameter regenerasi token tidak valid." };
  }

  try {
    if (!(await assertEventOwner(cleanEventId))) {
      return { ok: false, error: "Akses ditolak atau event tidak ditemukan." };
    }

    const existing = await prisma.participant.findFirst({
      where: { id: cleanParticipantId, eventId: cleanEventId },
      select: { id: true, recapToken: true },
    });
    if (!existing) {
      return { ok: false, error: "Peserta tidak ditemukan." };
    }

    const newToken = generateRecapToken();
    await prisma.participant.update({
      where: { id: existing.id },
      data: { recapToken: newToken },
    });

    revalidateEventPaths(cleanEventId);
    if (existing.recapToken) {
      revalidatePath(`/rekap/${existing.recapToken}`);
    }
    revalidatePath(`/rekap/${newToken}`);
    return { ok: true, token: newToken };
  } catch (error) {
    console.error("regenerateParticipantRecapTokenAction error:", error);
    return {
      ok: false,
      error: "Gagal memperbarui token link peserta.",
    };
  }
}
