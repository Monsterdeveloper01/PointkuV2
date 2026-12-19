"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import type { ActionResult } from "@/app/events/actions";
import {
  canJudgeAccessCategory,
  isValidJudgePinFormat,
  sanitizeJudgePin,
} from "@/core/judge-auth";
import {
  JUDGE_SESSION_COOKIE,
  verifyActiveJudgeSession,
} from "@/core/judge-auth/session";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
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

  try {
    const event = await prisma.event.findFirst({
      where: { judgePin: pin },
      select: { id: true, status: true },
    });

    if (!event) {
      return { ok: false, error: "Kode PIN event tidak ditemukan." };
    }

    if (event.status !== "ACTIVE") {
      return {
        ok: false,
        error: "Event ini belum aktif atau sudah diarsipkan oleh panitia.",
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
      return {
        ok: false,
        error:
          "Nama juri tidak terdaftar di Master Juri event ini. Pastikan ejaan sesuai atau hubungi panitia.",
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(
      JUDGE_SESSION_COOKIE,
      JSON.stringify({
        eventId: event.id,
        judgeId: judge.id,
        judgeName: judge.name,
        pin,
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 12,
      }
    );

    revalidatePath("/juri");
    return { ok: true };
  } catch (error) {
    console.error("enterJudgePortalAction error:", error);
    return { ok: false, error: "Gagal memverifikasi akses juri." };
  }
}

export async function leaveJudgePortalAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(JUDGE_SESSION_COOKIE);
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
        error: "Modul Rubrik & Bobot tidak aktif pada event ini.",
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

    const scoreCheck = validateCategoryJudgeScores(
      configCheck.data,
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
      select: { id: true },
    });

    if (existing) {
      await prisma.score.update({
        where: { id: existing.id },
        data: {
          scoreData: scoreCheck.scoreData as unknown as Prisma.InputJsonValue,
          totalScore: scoreCheck.totalScore,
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

function parseMatchScore(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 9999) return null;
  return num;
}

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

  const scoreA = parseMatchScore(input.scoreA);
  const scoreB = parseMatchScore(input.scoreB);
  if (scoreA === null || scoreB === null) {
    return { ok: false, error: "Skor harus bilangan bulat 0–9.999." };
  }

  try {
    const match = await prisma.match.findFirst({
      where: { id: input.matchId.trim(), eventId: verified.event.id },
      select: { id: true, categoryId: true, status: true },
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

    await prisma.match.update({
      where: { id: match.id },
      data: {
        scoreA,
        scoreB,
        status: match.status === "FINISHED" ? "FINISHED" : "LIVE",
        updatedBy: verified.judge.name,
      },
    });

    revalidatePath("/juri");
    revalidatePath(`/events/${verified.event.id}/bracket`);
    revalidatePath(`/events/${verified.event.id}/bracket/view`);
    revalidatePath(`/events/${verified.event.id}/leaderboard`);
    return { ok: true };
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

  const scoreA = parseMatchScore(input.scoreA);
  const scoreB = parseMatchScore(input.scoreB);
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
        nextMatchId: true,
        nextSlot: true,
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

    const winnerId = input.winnerId.trim();
    if (
      !winnerId ||
      (winnerId !== match.participantAId && winnerId !== match.participantBId)
    ) {
      return {
        ok: false,
        error: "Pemenang harus salah satu peserta di pertandingan ini.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.match.update({
        where: { id: match.id },
        data: {
          scoreA,
          scoreB,
          winnerId,
          status: "FINISHED",
          updatedBy: verified.judge.name,
        },
      });

      if (
        match.nextMatchId &&
        (match.nextSlot === "A" || match.nextSlot === "B")
      ) {
        await tx.match.update({
          where: { id: match.nextMatchId },
          data:
            match.nextSlot === "A"
              ? { participantAId: winnerId }
              : { participantBId: winnerId },
        });
      }
    });

    revalidatePath("/juri");
    revalidatePath(`/events/${verified.event.id}/bracket`);
    revalidatePath(`/events/${verified.event.id}/bracket/view`);
    revalidatePath(`/events/${verified.event.id}/leaderboard`);
    return { ok: true };
  } catch (error) {
    console.error("finishMatchAction error:", error);
    return { ok: false, error: "Gagal menetapkan pemenang pertandingan." };
  }
}
