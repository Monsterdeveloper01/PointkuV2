"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import { DEMO_READ_ONLY_ERROR, isDemoEventId } from "@/core/auth/demo";
import {
  canJudgeAccessCategory,
  canJudgeAccessSection,
  isValidJudgePinFormat,
  sanitizeJudgePin,
} from "@/core/judge-auth";
import {
  createJudgeSession,
  destroyJudgeSession,
  verifyActiveJudgeSession,
} from "@/core/judge-auth/session";
import {
  checkRateLimit,
  clearRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  completeMatchAndAdvance,
  parseMatchScore as parseSharedMatchScore,
  saveLiveMatchScore,
} from "@/modules/bracket/match-update";
import { normalizeTournamentFormat } from "@/modules/bracket/group-stage";
import { calculateCategoryRubricScore } from "@/modules/rubric";
import { saveTimerAndApplyPenalty } from "@/app/events/[id]/timer/actions";
import type { TimerSegmentUsage } from "@/modules/rubric/timer";
import { validatePenaltyLogInput } from "@/modules/rubric/penalty";
import {
  getCategoryRubricConfig,
  validateCategoryJudgeScores,
  validateCategoryRubricConfig,
} from "@/modules/rubric/validation";

export async function enterJudgePortalAction(input: {
  pin: string;
  judgeName: string;
}): Promise<ActionResult> {
  const pin = sanitizeJudgePin(input.pin);
  const judgeName = input.judgeName.trim();

  if (!isValidJudgePinFormat(pin)) {
    return {
      ok: false,
      error: "Format kode PIN tidak valid (4–12 karakter huruf/angka).",
    };
  }

  if (judgeName.length < 2 || judgeName.length > 80) {
    return { ok: false, error: "Nama juri harus 2–80 karakter." };
  }

  const ip = await getRequestClientIp();
  const limitKey = `juri-login:${ip}`;
  const limitCheck = checkRateLimit(limitKey, 8);
  if (!limitCheck.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan masuk juri. Silakan tunggu ${formatWaitTime(limitCheck.retryAfterSeconds)}.`,
    };
  }

  const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

  try {
    const event = await prisma.event.findFirst({
      where: { judgePin: pin },
      select: { id: true, status: true },
    });

    if (!event || event.status !== "ACTIVE") {
      recordRateLimitHit(limitKey, FIFTEEN_MINUTES_MS);
      return {
        ok: false,
        error: "Kode PIN event atau nama juri tidak sesuai.",
      };
    }

    const judge = await prisma.judge.findFirst({
      where: {
        eventId: event.id,
        name: { equals: judgeName, mode: "insensitive" },
      },
      select: { id: true, name: true },
    });

    if (!judge) {
      recordRateLimitHit(limitKey, FIFTEEN_MINUTES_MS);
      return {
        ok: false,
        error: "Kode PIN event atau nama juri tidak sesuai.",
      };
    }

    clearRateLimit(limitKey);
    await createJudgeSession({
      eventId: event.id,
      judgeId: judge.id,
      judgeName: judge.name,
      pin,
    });

    revalidatePath("/juri");
    return { ok: true };
  } catch (error) {
    console.error("enterJudgePortalAction error:", error);
    return { ok: false, error: "Gagal memverifikasi akses juri." };
  }
}

export async function leaveJudgePortalAction(): Promise<void> {
  await destroyJudgeSession();
  revalidatePath("/juri");
}

export async function submitJudgeScoreAction(input: {
  participantId: string;
  scores: Record<string, unknown>;
  notes?: string;
}): Promise<ActionResult<{ totalScore: number }>> {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    return {
      ok: false,
      error: "Sesi juri tidak valid atau event sudah tidak aktif. Masuk ulang.",
    };
  }
  if (isDemoEventId(verified.event.id)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const participantId = input.participantId.trim();
  if (!participantId) {
    return { ok: false, error: "Peserta belum dipilih." };
  }

  try {
    const [participant, rubricModule] = await Promise.all([
      prisma.participant.findFirst({
        where: { id: participantId, eventId: verified.event.id },
        select: { id: true, categoryId: true },
      }),
      prisma.eventModule.findFirst({
        where: {
          eventId: verified.event.id,
          module: { slug: "rubric" },
        },
        select: { config: true },
      }),
    ]);

    if (!participant) {
      return { ok: false, error: "Peserta tidak ditemukan di event ini." };
    }

    if (
      !canJudgeAccessCategory(
        verified.judge.categoryIds,
        participant.categoryId
      )
    ) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin menilai jenjang peserta ini.",
      };
    }

    if (!rubricModule) {
      return {
        ok: false,
        error: "Modul Inti Penjurian tidak aktif pada event ini.",
      };
    }

    const categoryConfig = getCategoryRubricConfig(
      rubricModule.config,
      participant.categoryId
    );
    const configCheck = validateCategoryRubricConfig(categoryConfig);
    if (!configCheck.ok) {
      return {
        ok: false,
        error: `Konfigurasi rubrik jenjang ini belum siap: ${configCheck.error}`,
      };
    }

    // Filter rubric to ONLY sections assigned to this judge in this category
    const allowedSections = configCheck.data.sections.filter((sec) =>
      canJudgeAccessSection(
        verified.judge.criteriaAssignments,
        participant.categoryId,
        sec.id
      )
    );
    if (allowedSections.length === 0) {
      return {
        ok: false,
        error: "Anda belum memiliki penugasan kriteria pada jenjang ini.",
      };
    }

    const filteredConfig = {
      ...configCheck.data,
      sections: allowedSections,
    };

    const scoreCheck = validateCategoryJudgeScores(
      filteredConfig,
      input.scores,
      input.notes,
      participant.categoryId
    );
    if (!scoreCheck.ok) {
      return { ok: false, error: scoreCheck.error };
    }

    const existing = await prisma.score.findFirst({
      where: {
        eventId: verified.event.id,
        participantId: participant.id,
        moduleSlug: "rubric",
        judgeName: verified.judge.name,
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, scoreData: true },
    });

    if (existing) {
      // Merge newly saved sub-criterion scores with any previously saved sections by this judge
      const prevData =
        existing.scoreData && typeof existing.scoreData === "object"
          ? (existing.scoreData as Record<string, unknown>)
          : {};
      const prevScores =
        prevData.scores && typeof prevData.scores === "object"
          ? (prevData.scores as Record<string, number>)
          : {};
      const mergedScores: Record<string, number> = {
        ...prevScores,
        ...scoreCheck.scoreData.scores,
      };
      const mergedNotes =
        scoreCheck.scoreData.notes !== undefined
          ? scoreCheck.scoreData.notes
          : typeof prevData.notes === "string"
            ? prevData.notes
            : undefined;

      // Recompute judge's stored total using proper rubric weighting (MULTIPLIER / PERCENTAGE)
      const mergedTotal =
        Object.keys(mergedScores).length ===
        Object.keys(scoreCheck.scoreData.scores).length
          ? scoreCheck.totalScore
          : calculateCategoryRubricScore(filteredConfig, mergedScores);

      await prisma.score.update({
        where: { id: existing.id },
        data: {
          scoreData: {
            categoryId: participant.categoryId,
            scores: mergedScores,
            ...(mergedNotes ? { notes: mergedNotes } : {}),
          } as unknown as Prisma.InputJsonValue,
          totalScore: Math.round(mergedTotal * 100) / 100,
        },
      });
    } else {
      await prisma.score.create({
        data: {
          eventId: verified.event.id,
          participantId: participant.id,
          moduleSlug: "rubric",
          judgeName: verified.judge.name,
          scoreData: scoreCheck.scoreData as unknown as Prisma.InputJsonValue,
          totalScore: scoreCheck.totalScore,
        },
      });
    }

    revalidatePath("/juri");
    revalidatePath(`/juri/nilai/${participant.id}`);
    revalidatePath(`/events/${verified.event.id}`);
    revalidatePath(`/events/${verified.event.id}/leaderboard`);
    return { ok: true, totalScore: scoreCheck.totalScore };
  } catch (error) {
    console.error("submitJudgeScoreAction error:", error);
    return { ok: false, error: "Gagal menyimpan penilaian." };
  }
}

// ---------------------------------------------------------------------------
// Bracket / Match Scoring (Wasit / Juri)
// ---------------------------------------------------------------------------

export async function updateMatchScoreAction(input: {
  matchId: string;
  scoreA: unknown;
  scoreB: unknown;
}): Promise<ActionResult> {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    return {
      ok: false,
      error: "Sesi juri tidak valid atau event sudah tidak aktif.",
    };
  }

  if (!verified.judge.canManageBracket) {
    return {
      ok: false,
      error: "Akun juri Anda tidak memiliki izin sebagai Wasit / Operator Bracket.",
    };
  }
  if (isDemoEventId(verified.event.id)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const scoreA = parseSharedMatchScore(input.scoreA);
  const scoreB = parseSharedMatchScore(input.scoreB);
  if (scoreA === null || scoreB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }

  try {
    const match = await prisma.match.findFirst({
      where: { id: input.matchId.trim(), eventId: verified.event.id },
      select: { id: true, categoryId: true },
    });
    if (!match) {
      return { ok: false, error: "Pertandingan tidak ditemukan." };
    }
    if (!canJudgeAccessCategory(verified.judge.categoryIds, match.categoryId)) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin menilai pertandingan jenjang ini.",
      };
    }

    return await saveLiveMatchScore({
      eventId: verified.event.id,
      matchId: match.id,
      scoreA,
      scoreB,
      updatedBy: verified.judge.name,
    });
  } catch (error) {
    console.error("updateMatchScoreAction error:", error);
    return { ok: false, error: "Gagal menyimpan skor pertandingan." };
  }
}

export async function finishMatchAction(input: {
  matchId: string;
  scoreA: unknown;
  scoreB: unknown;
  winnerId: string;
}): Promise<ActionResult> {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    return {
      ok: false,
      error: "Sesi juri tidak valid atau event sudah tidak aktif.",
    };
  }

  if (!verified.judge.canManageBracket) {
    return {
      ok: false,
      error: "Akun juri Anda tidak memiliki izin sebagai Wasit / Operator Bracket.",
    };
  }
  if (isDemoEventId(verified.event.id)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const scoreA = parseSharedMatchScore(input.scoreA);
  const scoreB = parseSharedMatchScore(input.scoreB);
  if (scoreA === null || scoreB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }

  try {
    const match = await prisma.match.findFirst({
      where: { id: input.matchId.trim(), eventId: verified.event.id },
      select: {
        id: true,
        categoryId: true,
        participantAId: true,
        participantBId: true,
      },
    });

    if (!match) {
      return { ok: false, error: "Pertandingan tidak ditemukan." };
    }
    if (!canJudgeAccessCategory(verified.judge.categoryIds, match.categoryId)) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin menetapkan pemenang jenjang ini.",
      };
    }

    if (scoreA === scoreB) {
      return {
        ok: false,
        error:
          "Skor masih seri. Tambahkan skor/adu penalti agar sistem dapat menentukan pemenang otomatis.",
      };
    }

    const expectedWinnerId =
      scoreA > scoreB ? match.participantAId : match.participantBId;
    if (!expectedWinnerId) {
      return { ok: false, error: "Data peserta pertandingan belum lengkap." };
    }

    return await completeMatchAndAdvance({
      eventId: verified.event.id,
      matchId: match.id,
      scoreA,
      scoreB,
      winnerId: expectedWinnerId,
      updatedBy: verified.judge.name,
    });
  } catch (error) {
    console.error("finishMatchAction error:", error);
    return { ok: false, error: "Gagal menetapkan pemenang pertandingan." };
  }
}

// ---------------------------------------------------------------------------
// Penalty Logging by Authorized Judge / Field Supervisor
// ---------------------------------------------------------------------------

export async function submitJudgePenaltyAction(input: {
  categoryId: string;
  participantId: string;
  ruleId?: string | null;
  label?: string;
  pointsPerUnit?: unknown;
  qty: unknown;
  note?: string;
}): Promise<ActionResult<{ logId: string; totalDeduction: number }>> {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    return {
      ok: false,
      error: "Sesi juri tidak valid atau event sudah tidak aktif. Masuk ulang.",
    };
  }

  if (!verified.judge.canManagePenalty) {
    return {
      ok: false,
      error: "Akun juri Anda tidak memiliki izin mencatat pengurangan nilai (penalti).",
    };
  }
  if (isDemoEventId(verified.event.id)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const cleanCategoryId = input.categoryId.trim();
  const cleanParticipantId = input.participantId.trim();
  const cleanRuleId = input.ruleId?.trim() || null;

  if (!cleanCategoryId || !cleanParticipantId) {
    return { ok: false, error: "Jenjang dan peserta wajib dipilih." };
  }

  if (!canJudgeAccessCategory(verified.judge.categoryIds, cleanCategoryId)) {
    return {
      ok: false,
      error: "Anda tidak memiliki izin akses pada jenjang peserta ini.",
    };
  }

  try {
    const [rubricModule, participant] = await Promise.all([
      prisma.eventModule.findFirst({
        where: { eventId: verified.event.id, module: { slug: "rubric" } },
        select: { id: true },
      }),
      prisma.participant.findFirst({
        where: {
          id: cleanParticipantId,
          eventId: verified.event.id,
          categoryId: cleanCategoryId,
        },
        select: { id: true },
      }),
    ]);

    if (!rubricModule) {
      return {
        ok: false,
        error: "Fitur penalti hanya tersedia jika Modul Inti Penjurian aktif.",
      };
    }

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
          eventId: verified.event.id,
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
        eventId: verified.event.id,
        categoryId: cleanCategoryId,
        participantId: cleanParticipantId,
        ruleId: cleanRuleId,
        label: validated.data.label,
        pointsPerUnit: validated.data.pointsPerUnit,
        qty: validated.data.qty,
        totalDeduction: validated.data.totalDeduction,
        note: validated.data.note,
        recordedBy: verified.judge.name,
      },
      select: { id: true, totalDeduction: true },
    });

    revalidatePath("/juri");
    revalidatePath(`/juri/nilai/${cleanParticipantId}`);
    revalidatePath(`/events/${verified.event.id}/penalties`);
    revalidatePath(`/events/${verified.event.id}/leaderboard`);
    revalidatePath(`/events/${verified.event.id}/reports`);
    return {
      ok: true,
      logId: created.id,
      totalDeduction: created.totalDeduction,
    };
  } catch (error) {
    console.error("submitJudgePenaltyAction error:", error);
    return { ok: false, error: "Gagal mencatat penalti." };
  }
}

export async function submitJudgeTimerLogAction(input: {
  categoryId: string;
  participantId: string;
  totalActiveSeconds: number;
  segmentDurations?: TimerSegmentUsage[];
}): Promise<
  ActionResult<{
    timerLogId: string;
    calculatedPenalty: number;
    appliedPenaltyLogId: string | null;
  }>
> {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    return {
      ok: false,
      error: "Sesi juri tidak valid atau event sudah tidak aktif. Masuk ulang.",
    };
  }

  if (!verified.judge.canManageTimer) {
    return {
      ok: false,
      error: "Akun juri Anda tidak memiliki izin mengelola Timer Lapangan.",
    };
  }
  if (isDemoEventId(verified.event.id)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const cleanCategoryId = input.categoryId.trim();
  const cleanParticipantId = input.participantId.trim();

  if (!cleanCategoryId || !cleanParticipantId) {
    return { ok: false, error: "Jenjang dan peserta wajib dipilih." };
  }

  if (!canJudgeAccessCategory(verified.judge.categoryIds, cleanCategoryId)) {
    return {
      ok: false,
      error: "Anda tidak memiliki izin akses pada jenjang peserta ini.",
    };
  }

  return saveTimerAndApplyPenalty({
    eventId: verified.event.id,
    categoryId: cleanCategoryId,
    participantId: cleanParticipantId,
    recordedBy: verified.judge.name,
    judgeId: verified.judge.id,
    totalActiveSeconds: input.totalActiveSeconds,
    segmentDurations: input.segmentDurations,
  });
}

export async function saveJudgeGroupMatchScoreAction(
  matchId: string,
  scoreA: number,
  scoreB: number,
  status: "LIVE" | "FINISHED"
): Promise<ActionResult> {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    return {
      ok: false,
      error: "Sesi juri tidak valid atau event sudah tidak aktif.",
    };
  }

  if (!verified.judge.canManageBracket) {
    return {
      ok: false,
      error: "Akun juri Anda tidak memiliki izin sebagai Wasit / Operator Bracket.",
    };
  }
  if (isDemoEventId(verified.event.id)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const cleanMatchId = matchId.trim();
  const parsedA = parseSharedMatchScore(scoreA);
  const parsedB = parseSharedMatchScore(scoreB);
  if (!cleanMatchId) {
    return { ok: false, error: "ID pertandingan tidak valid." };
  }
  if (parsedA === null || parsedB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }
  if (status !== "LIVE" && status !== "FINISHED") {
    return { ok: false, error: "Status pertandingan tidak valid." };
  }

  try {
    const match = await prisma.match.findFirst({
      where: {
        id: cleanMatchId,
        eventId: verified.event.id,
      },
      select: {
        id: true,
        stage: true,
        categoryId: true,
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
      return {
        ok: false,
        error:
          "Jenjang ini sedang memakai format Gugur Langsung (tidak menggunakan skor fase grup).",
      };
    }
    if (!canJudgeAccessCategory(verified.judge.categoryIds, match.categoryId)) {
      return {
        ok: false,
        error: "Anda tidak memiliki izin menilai pertandingan jenjang ini.",
      };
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
        updatedBy: verified.judge.name,
      },
    });

    revalidatePath(`/events/${verified.event.id}/bracket`);
    revalidatePath(`/events/${verified.event.id}/bracket/view`);
    revalidatePath(`/events/${verified.event.id}/leaderboard`);
    revalidatePath("/juri");
    return { ok: true };
  } catch (error) {
    console.error("saveJudgeGroupMatchScoreAction error:", error);
    return { ok: false, error: "Gagal menyimpan skor pertandingan grup." };
  }
}
