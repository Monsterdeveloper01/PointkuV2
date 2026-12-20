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
import { generateSingleEliminationMatches } from "@/modules/bracket/generate";
import {
  buildCrossGroupKnockoutSeeds,
  computeGroupStandings,
  generateRoundRobinPairs,
  normalizeTournamentFormat,
} from "@/modules/bracket/group-stage";
import { parseMatchScore } from "@/modules/bracket/match-update";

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
      error: "Modul Turnamen, Liga & Bracket tidak aktif pada event ini.",
    };
  }
  return { ok: true as const, user };
}

function revalidateBracketPaths(eventId: string) {
  revalidatePath(`/events/${eventId}/bracket`);
  revalidatePath(`/events/${eventId}/bracket/view`);
  revalidatePath(`/events/${eventId}/leaderboard`);
  revalidatePath("/juri");
}

const KNOCKOUT_GROUP_STAGE_ERROR =
  "Jenjang ini sedang memakai format Gugur Langsung. Ubah format ke Liga atau Fase Grup → Gugur terlebih dahulu.";

async function assertGroupStageCategory(eventId: string, categoryId: string) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, eventId },
    select: { id: true, format: true, tournamentFormat: true },
  });
  if (!category) {
    return {
      ok: false as const,
      error: "Jenjang tidak ditemukan pada event ini.",
    };
  }
  if (category.format !== "BRACKET") {
    return {
      ok: false as const,
      error: "Jenjang ini tidak menggunakan format Bagan / Turnamen.",
    };
  }
  if (normalizeTournamentFormat(category.tournamentFormat) === "KNOCKOUT") {
    return {
      ok: false as const,
      error: KNOCKOUT_GROUP_STAGE_ERROR,
    };
  }
  return { ok: true as const, category };
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function saveTournamentSettingsAction(
  eventId: string,
  categoryId: string,
  data: {
    tournamentFormat: "KNOCKOUT" | "ROUND_ROBIN" | "GROUP_KNOCKOUT";
    pointsWin: number;
    pointsDraw: number;
    pointsLoss: number;
    advancePerGroup: number;
  }
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }

  const tournamentFormat = normalizeTournamentFormat(data.tournamentFormat);
  const pointsWin = Math.trunc(Number(data.pointsWin));
  const pointsDraw = Math.trunc(Number(data.pointsDraw));
  const pointsLoss = Math.trunc(Number(data.pointsLoss));
  const advancePerGroup = Math.trunc(Number(data.advancePerGroup));

  if (
    !Number.isFinite(pointsWin) ||
    !Number.isFinite(pointsDraw) ||
    !Number.isFinite(pointsLoss) ||
    pointsWin < 0 ||
    pointsDraw < 0 ||
    pointsLoss < 0 ||
    pointsWin > 100 ||
    pointsDraw > 100 ||
    pointsLoss > 100
  ) {
    return { ok: false, error: "Pengaturan poin harus bilangan bulat 0–100." };
  }

  if (!Number.isFinite(advancePerGroup) || advancePerGroup < 1 || advancePerGroup > 16) {
    return { ok: false, error: "Jumlah lolos per grup harus antara 1–16 tim." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const category = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: { id: true, format: true },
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

    await prisma.category.update({
      where: { id: category.id },
      data: {
        tournamentFormat,
        pointsWin,
        pointsDraw,
        pointsLoss,
        advancePerGroup,
      },
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("saveTournamentSettingsAction error:", error);
    return { ok: false, error: "Gagal menyimpan pengaturan format turnamen." };
  }
}

export async function createTournamentGroupAction(
  eventId: string,
  categoryId: string,
  name: string
): Promise<ActionResult<{ id: string }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  const cleanName = name.trim();

  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }
  if (cleanName.length < 1 || cleanName.length > 60) {
    return { ok: false, error: "Nama grup harus 1–60 karakter." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertGroupStageCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

    const lastGroup = await prisma.tournamentGroup.findFirst({
      where: { eventId: cleanEventId, categoryId: cleanCategoryId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    const created = await prisma.tournamentGroup.create({
      data: {
        eventId: cleanEventId,
        categoryId: cleanCategoryId,
        name: cleanName,
        sortOrder: (lastGroup?.sortOrder ?? -1) + 1,
      },
      select: { id: true },
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true, id: created.id };
  } catch (error) {
    console.error("createTournamentGroupAction error:", error);
    return { ok: false, error: "Gagal membuat grup baru." };
  }
}

export async function deleteTournamentGroupAction(
  eventId: string,
  groupId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanGroupId = groupId.trim();
  if (!cleanEventId || !cleanGroupId) {
    return { ok: false, error: "ID event atau grup tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const group = await prisma.tournamentGroup.findFirst({
      where: { id: cleanGroupId, eventId: cleanEventId },
      select: { id: true },
    });
    if (!group) {
      return { ok: false, error: "Grup tidak ditemukan pada event ini." };
    }

    await prisma.$transaction(async (tx) => {
      await tx.match.deleteMany({
        where: {
          eventId: cleanEventId,
          stage: "GROUP",
          groupId: group.id,
        },
      });
      await tx.tournamentGroup.delete({
        where: { id: group.id },
      });
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("deleteTournamentGroupAction error:", error);
    return { ok: false, error: "Gagal menghapus grup." };
  }
}

export async function assignTeamToGroupAction(
  eventId: string,
  categoryId: string,
  groupId: string | null,
  participantId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  const cleanGroupId = groupId ? groupId.trim() : null;
  const cleanParticipantId = participantId.trim();

  if (!cleanEventId || !cleanCategoryId || !cleanParticipantId) {
    return { ok: false, error: "Parameter penempatan tim tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertGroupStageCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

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

    if (cleanGroupId) {
      const targetGroup = await prisma.tournamentGroup.findFirst({
        where: {
          id: cleanGroupId,
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
        },
        select: { id: true },
      });
      if (!targetGroup) {
        return { ok: false, error: "Grup tujuan tidak ditemukan pada jenjang ini." };
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.tournamentGroupTeam.deleteMany({
        where: {
          participantId: cleanParticipantId,
          group: {
            eventId: cleanEventId,
            categoryId: cleanCategoryId,
          },
        },
      });

      if (cleanGroupId) {
        await tx.tournamentGroupTeam.create({
          data: {
            groupId: cleanGroupId,
            participantId: cleanParticipantId,
          },
        });
      }
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("assignTeamToGroupAction error:", error);
    return { ok: false, error: "Gagal memindahkan peserta ke grup." };
  }
}

export async function assignTeamsRandomlyToGroupsAction(
  eventId: string,
  categoryId: string,
  groupCount: number
): Promise<ActionResult<{ groupCount: number }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  const count = Math.trunc(Number(groupCount));

  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }
  if (!Number.isFinite(count) || count < 1 || count > 26) {
    return { ok: false, error: "Jumlah grup harus antara 1 sampai 26." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertGroupStageCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

    const participants = await prisma.participant.findMany({
      where: { eventId: cleanEventId, categoryId: cleanCategoryId },
      select: { id: true },
    });

    if (participants.length === 0) {
      return {
        ok: false,
        error: "Belum ada peserta pada jenjang ini untuk dibagi ke grup.",
      };
    }

    const shuffled = shuffleArray(participants.map((p) => p.id));

    await prisma.$transaction(async (tx) => {
      await tx.match.deleteMany({
        where: {
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
          stage: "GROUP",
        },
      });
      await tx.tournamentGroup.deleteMany({
        where: {
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
        },
      });

      const createdGroupIds: string[] = [];
      for (let i = 0; i < count; i++) {
        const label = String.fromCharCode(65 + i);
        const group = await tx.tournamentGroup.create({
          data: {
            eventId: cleanEventId,
            categoryId: cleanCategoryId,
            name: `Grup ${label}`,
            sortOrder: i,
          },
          select: { id: true },
        });
        createdGroupIds.push(group.id);
      }

      if (shuffled.length > 0 && createdGroupIds.length > 0) {
        await tx.tournamentGroupTeam.createMany({
          data: shuffled.map((participantId, idx) => ({
            groupId: createdGroupIds[idx % createdGroupIds.length],
            participantId,
          })),
        });
      }
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true, groupCount: count };
  } catch (error) {
    console.error("assignTeamsRandomlyToGroupsAction error:", error);
    return { ok: false, error: "Gagal membagi peserta secara acak ke grup." };
  }
}

export async function generateGroupScheduleAction(
  eventId: string,
  categoryId: string,
  doubleRound?: boolean
): Promise<ActionResult<{ matchCount: number }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const categoryCheck = await assertGroupStageCategory(
      cleanEventId,
      cleanCategoryId
    );
    if (!categoryCheck.ok) return categoryCheck;

    const groups = await prisma.tournamentGroup.findMany({
      where: { eventId: cleanEventId, categoryId: cleanCategoryId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        teams: {
          select: { participantId: true },
        },
      },
    });

    const matchesToCreate: {
      eventId: string;
      categoryId: string;
      stage: string;
      groupId: string;
      round: number;
      matchOrder: number;
      participantAId: string;
      participantBId: string;
      isDraw: boolean;
      status: string;
    }[] = [];

    for (const group of groups) {
      const teamIds = group.teams.map((t) => t.participantId);
      if (teamIds.length < 2) continue;

      const pairs = generateRoundRobinPairs(teamIds, Boolean(doubleRound));
      for (const pair of pairs) {
        matchesToCreate.push({
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
          stage: "GROUP",
          groupId: group.id,
          round: pair.round,
          matchOrder: pair.matchOrder,
          participantAId: pair.participantAId,
          participantBId: pair.participantBId,
          isDraw: false,
          status: "PENDING",
        });
      }
    }

    if (matchesToCreate.length === 0) {
      return {
        ok: false,
        error: "Minimal ada 1 grup dengan 2 peserta untuk membuat jadwal pertandingan.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.match.deleteMany({
        where: {
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
          stage: "GROUP",
        },
      });

      await tx.match.createMany({
        data: matchesToCreate,
      });
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true, matchCount: matchesToCreate.length };
  } catch (error) {
    console.error("generateGroupScheduleAction error:", error);
    return { ok: false, error: "Gagal membuat jadwal pertandingan grup." };
  }
}

export async function saveGroupMatchScoreAction(
  eventId: string,
  matchId: string,
  scoreA: number,
  scoreB: number,
  status: "LIVE" | "FINISHED"
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanMatchId = matchId.trim();
  const parsedA = parseMatchScore(scoreA);
  const parsedB = parseMatchScore(scoreB);

  if (!cleanEventId || !cleanMatchId) {
    return { ok: false, error: "ID event atau pertandingan tidak valid." };
  }
  if (parsedA === null || parsedB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }
  if (status !== "LIVE" && status !== "FINISHED") {
    return { ok: false, error: "Status pertandingan tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const match = await prisma.match.findFirst({
      where: {
        id: cleanMatchId,
        eventId: cleanEventId,
      },
      select: {
        id: true,
        stage: true,
        participantAId: true,
        participantBId: true,
        category: {
          select: {
            format: true,
            tournamentFormat: true,
          },
        },
      },
    });
    if (!match) {
      return { ok: false, error: "Pertandingan grup tidak ditemukan." };
    }
    if (match.stage !== "GROUP") {
      return { ok: false, error: "Pertandingan ini bukan pertandingan fase grup." };
    }
    if (
      match.category.format !== "BRACKET" ||
      normalizeTournamentFormat(match.category.tournamentFormat) === "KNOCKOUT"
    ) {
      return { ok: false, error: KNOCKOUT_GROUP_STAGE_ERROR };
    }

    const isDraw = parsedA === parsedB;
    const winnerId =
      status === "FINISHED" && !isDraw
        ? parsedA > parsedB
          ? match.participantAId
          : match.participantBId
        : null;

    await prisma.match.update({
      where: { id: match.id },
      data: {
        scoreA: parsedA,
        scoreB: parsedB,
        status,
        isDraw,
        winnerId,
        updatedBy: authCheck.user.name || "Panitia",
      },
    });

    revalidateBracketPaths(cleanEventId);
    return { ok: true };
  } catch (error) {
    console.error("saveGroupMatchScoreAction error:", error);
    return { ok: false, error: "Gagal menyimpan skor pertandingan grup." };
  }
}

export async function advanceGroupsToKnockoutAction(
  eventId: string,
  categoryId: string
): Promise<ActionResult<{ matchCount: number; qualifiedCount: number }>> {
  const cleanEventId = eventId.trim();
  const cleanCategoryId = categoryId.trim();
  if (!cleanEventId || !cleanCategoryId) {
    return { ok: false, error: "ID event atau jenjang tidak valid." };
  }

  try {
    const authCheck = await assertOwnedBracketEvent(cleanEventId);
    if (!authCheck.ok) return authCheck;

    const category = await prisma.category.findFirst({
      where: { id: cleanCategoryId, eventId: cleanEventId },
      select: {
        id: true,
        format: true,
        tournamentFormat: true,
        pointsWin: true,
        pointsDraw: true,
        pointsLoss: true,
        advancePerGroup: true,
      },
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
    if (normalizeTournamentFormat(category.tournamentFormat) !== "GROUP_KNOCKOUT") {
      return {
        ok: false,
        error: "Fitur lolos ke babak gugur hanya tersedia untuk format Fase Grup → Gugur.",
      };
    }

    const [groups, groupMatches] = await Promise.all([
      prisma.tournamentGroup.findMany({
        where: { eventId: cleanEventId, categoryId: cleanCategoryId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          teams: {
            include: {
              participant: {
                select: { id: true, code: true, name: true },
              },
            },
          },
        },
      }),
      prisma.match.findMany({
        where: {
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
          stage: "GROUP",
        },
        select: {
          id: true,
          groupId: true,
          participantAId: true,
          participantBId: true,
          scoreA: true,
          scoreB: true,
          isDraw: true,
          status: true,
          winnerId: true,
        },
      }),
    ]);

    if (groups.length === 0) {
      return {
        ok: false,
        error: "Belum ada grup yang dibuat pada jenjang ini.",
      };
    }

    const orderedGroupStandings = groups.map((group) =>
      computeGroupStandings({
        teams: group.teams.map((t) => t.participant),
        matches: groupMatches.filter((m) => m.groupId === group.id),
        pointsWin: category.pointsWin,
        pointsDraw: category.pointsDraw,
        pointsLoss: category.pointsLoss,
      })
    );

    const qualifiedIds = buildCrossGroupKnockoutSeeds(
      orderedGroupStandings,
      category.advancePerGroup
    );

    if (qualifiedIds.length < 2) {
      return {
        ok: false,
        error: "Minimal 2 tim lolos untuk membentuk bagan fase gugur.",
      };
    }

    const generated = generateSingleEliminationMatches(qualifiedIds, "SEEDED");

    await prisma.$transaction(async (tx) => {
      await tx.match.deleteMany({
        where: {
          eventId: cleanEventId,
          categoryId: cleanCategoryId,
          stage: "KNOCKOUT",
        },
      });

      const tempToDbId = new Map<string, string>();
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
              eventId: cleanEventId,
              categoryId: cleanCategoryId,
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

    revalidateBracketPaths(cleanEventId);
    return {
      ok: true,
      matchCount: generated.length,
      qualifiedCount: qualifiedIds.length,
    };
  } catch (error) {
    console.error("advanceGroupsToKnockoutAction error:", error);
    return {
      ok: false,
      error: "Gagal meloloskan tim grup ke bagan fase gugur.",
    };
  }
}
