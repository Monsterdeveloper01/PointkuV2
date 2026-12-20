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
  generateSingleEliminationFromSlots,
  generateSingleEliminationMatches,
  validateBracketSlots,
} from "@/modules/bracket/generate";
import { normalizeTournamentFormat } from "@/modules/bracket/group-stage";
import {
  completeMatchAndAdvance,
  parseMatchScore,
  saveLiveMatchScore,
} from "@/modules/bracket/match-update";
import type { BracketSeedMode, GeneratedMatchNode } from "@/modules/bracket/types";

async function assertOwnedBracketEvent(eventId: string) {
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
        where: { module: { slug: "bracket" } },
        take: 1,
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
      error: "Modul Bagan & Bracket Turnamen tidak aktif pada event ini.",
    };
  }
  return { ok: true as const, user };
}

function revalidateBracketPaths(eventId: string) {
  revalidatePath(`/events/${eventId}`);
  revalidatePath(`/events/${eventId}/bracket`);
  revalidatePath(`/events/${eventId}/bracket/view`);
  revalidatePath(`/events/${eventId}/leaderboard`);
  revalidatePath("/juri");
}

async function assertKnockoutBracketCategory(
  eventId: string,
  categoryId: string
): Promise<ActionResult> {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, eventId },
    select: { id: true, format: true, tournamentFormat: true },
  });
  if (!category) {
    return { ok: false, error: "Jenjang tidak ditemukan pada event ini." };
  }
  if (category.format !== "BRACKET") {
    return {
      ok: false,
      error: "Jenjang ini tidak menggunakan format Bagan / Turnamen.",
    };
  }
  if (normalizeTournamentFormat(category.tournamentFormat) === "ROUND_ROBIN") {
    return {
      ok: false,
      error: "Jenjang ini memakai format Liga / Round-Robin (bukan bagan gugur).",
    };
  }
  return { ok: true };
}

async function replaceKnockoutMatches(
  eventId: string,
  categoryId: string,
  generated: GeneratedMatchNode[]
) {
  await prisma.$transaction(async (tx) => {
    // Remove only KNOCKOUT matches so GROUP stage matches are never touched
    await tx.match.deleteMany({
      where: { eventId, categoryId, stage: "KNOCKOUT" },
    });

    const tempToDbId = new Map<string, string>();
    // Create matches from final round backwards so nextMatchId is known immediately
    const maxRound = Math.max(...generated.map((m) => m.round));

    for (let round = maxRound; round >= 1; round--) {
      const nodes = generated
        .filter((m) => m.round === round)
        .sort((a, b) => a.matchOrder - b.matchOrder);

      for (const node of nodes) {
        const nextMatchId = node.nextTempId
          ? (tempToDbId.get(node.nextTempId) ?? null)
          : null;

        const created = await tx.match.create({
          data: {
            eventId,
            categoryId,
            stage: "KNOCKOUT",
            round: node.round,
            matchOrder: node.matchOrder,
            participantAId: node.participantAId,
            participantBId: node.participantBId,
            winnerId: node.winnerId,
            nextMatchId,
            nextSlot: node.nextSlot,
            status: node.status,
          },
          select: { id: true },
        });

        tempToDbId.set(node.tempId, created.id);
      }
    }
  });
}

export async function generateBracketAction(
  eventId: string,
  categoryId: string,
  mode: BracketSeedMode,
  orderedParticipantIds?: string[]
): Promise<ActionResult<{ matchCount: number }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }

  const seedMode: BracketSeedMode =
    mode === "RANDOM" ? "RANDOM" : mode === "CUSTOM" ? "CUSTOM" : "SEEDED";

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertKnockoutBracketCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

    const participants = await prisma.participant.findMany({
      where: { eventId: cleanEventId, categoryId: cleanCategoryId },
      orderBy: [{ code: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });

    if (participants.length < 2) {
      return {
        ok: false,
        error: "Minimal 2 peserta pada jenjang ini untuk membuat bagan.",
      };
    }

    const defaultIds = participants.map((p) => p.id);
    let finalParticipantIds = defaultIds;

    if (seedMode === "CUSTOM" && Array.isArray(orderedParticipantIds)) {
      const validSet = new Set(defaultIds);
      const picked = Array.from(
        new Set(
          orderedParticipantIds
            .map((id) => (typeof id === "string" ? id.trim() : ""))
            .filter((id) => validSet.has(id))
        )
      );
      const pickedSet = new Set(picked);
      const remaining = defaultIds.filter((id) => !pickedSet.has(id));
      finalParticipantIds = [...picked, ...remaining];
    }

    const generated = generateSingleEliminationMatches(
      finalParticipantIds,
      seedMode === "RANDOM" ? "RANDOM" : "SEEDED"
    );

    await replaceKnockoutMatches(cleanEventId, cleanCategoryId, generated);

    revalidateBracketPaths(cleanEventId);
    return { ok: true, matchCount: generated.length };
  } catch (error) {
    console.error("generateBracketAction error:", error);
    return { ok: false, error: "Gagal membuat bagan turnamen." };
  }
}

export async function resetBracketAction(
  eventId: string,
  categoryId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "Parameter reset bagan tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertKnockoutBracketCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

    await prisma.match.deleteMany({
      where: {
        eventId: cleanEventId,
        categoryId: cleanCategoryId,
        stage: "KNOCKOUT",
      },
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("resetBracketAction error:", error);
    return { ok: false, error: "Gagal mereset bagan turnamen." };
  }
}

export async function generateCustomSlotsBracketAction(
  eventId: string,
  categoryId: string,
  slots: (string | null)[]
): Promise<ActionResult<{ matchCount: number; byeCount: number }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertKnockoutBracketCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

    const participants = await prisma.participant.findMany({
      where: { eventId: cleanEventId, categoryId: cleanCategoryId },
      select: { id: true },
    });

    if (participants.length < 2) {
      return {
        ok: false,
        error: "Minimal 2 peserta pada jenjang ini untuk membuat bagan.",
      };
    }

    const validIds = participants.map((p) => p.id);
    const normalizedSlots = Array.isArray(slots)
      ? slots.map((id) => (typeof id === "string" && id.trim() ? id.trim() : null))
      : [];

    const check = validateBracketSlots(normalizedSlots, validIds);
    if (!check.ok) {
      return { ok: false, error: check.errors[0] };
    }

    const generated = generateSingleEliminationFromSlots(
      normalizedSlots,
      validIds
    );

    await replaceKnockoutMatches(cleanEventId, cleanCategoryId, generated);

    revalidateBracketPaths(cleanEventId);
    return { ok: true, matchCount: generated.length, byeCount: check.byeCount };
  } catch (error) {
    console.error("generateCustomSlotsBracketAction error:", error);
    return { ok: false, error: "Gagal menyimpan bagan kustom." };
  }
}

export async function updateBracketMatchScoreAsOwnerAction(
  eventId: string,
  input: { matchId: string; scoreA: unknown; scoreB: unknown }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const scoreA = parseMatchScore(input.scoreA);
  const scoreB = parseMatchScore(input.scoreB);
  if (!cleanEventId || scoreA === null || scoreB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    return await saveLiveMatchScore({
      eventId: cleanEventId,
      matchId: input.matchId.trim(),
      scoreA,
      scoreB,
      updatedBy: authCheck.user.name || "Panitia",
    });
  } catch (error) {
    console.error("updateBracketMatchScoreAsOwnerAction error:", error);
    return { ok: false, error: "Gagal menyimpan skor pertandingan." };
  }
}

export async function finishBracketMatchAsOwnerAction(
  eventId: string,
  input: {
    matchId: string;
    scoreA: unknown;
    scoreB: unknown;
    winnerId: string;
  }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const scoreA = parseMatchScore(input.scoreA);
  const scoreB = parseMatchScore(input.scoreB);
  if (!cleanEventId || scoreA === null || scoreB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    return await completeMatchAndAdvance({
      eventId: cleanEventId,
      matchId: input.matchId.trim(),
      scoreA,
      scoreB,
      winnerId: input.winnerId.trim(),
      updatedBy: authCheck.user.name || "Panitia",
    });
  } catch (error) {
    console.error("finishBracketMatchAsOwnerAction error:", error);
    return { ok: false, error: "Gagal menetapkan pemenang pertandingan." };
  }
}
