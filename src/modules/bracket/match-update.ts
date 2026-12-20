import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { normalizeTournamentFormat } from "./group-stage";

function assertKnockoutMatch(match: {
  stage: string;
  category: { format: string; tournamentFormat: string };
}): { ok: true } | { ok: false; error: string } {
  if (match.stage === "GROUP") {
    return {
      ok: false,
      error: "Pertandingan fase grup harus diperbarui melalui panel skor grup.",
    };
  }
  if (
    match.category.format !== "BRACKET" ||
    normalizeTournamentFormat(match.category.tournamentFormat) === "ROUND_ROBIN"
  ) {
    return {
      ok: false,
      error: "Jenjang ini memakai format Liga / Round-Robin (bukan bagan gugur).",
    };
  }
  return { ok: true };
}

export function parseMatchScore(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 9999) return null;
  return num;
}

export function revalidateBracketViews(eventId: string) {
  revalidatePath("/juri");
  revalidatePath(`/events/${eventId}/bracket`);
  revalidatePath(`/events/${eventId}/bracket/view`);
  revalidatePath(`/events/${eventId}/leaderboard`);
  revalidatePath(`/events/${eventId}/awards`);
  revalidatePath(`/events/${eventId}/reports`);
}

export async function saveLiveMatchScore({
  eventId,
  matchId,
  scoreA,
  scoreB,
  updatedBy,
}: {
  eventId: string;
  matchId: string;
  scoreA: number;
  scoreB: number;
  updatedBy: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const match = await prisma.match.findFirst({
    where: { id: matchId, eventId },
    select: {
      id: true,
      stage: true,
      status: true,
      category: { select: { format: true, tournamentFormat: true } },
    },
  });
  if (!match) {
    return { ok: false, error: "Pertandingan tidak ditemukan." };
  }
  const guard = assertKnockoutMatch(match);
  if (!guard.ok) return guard;

  await prisma.match.update({
    where: { id: match.id },
    data: {
      scoreA,
      scoreB,
      status: match.status === "FINISHED" ? "FINISHED" : "LIVE",
      updatedBy,
    },
  });

  revalidateBracketViews(eventId);
  return { ok: true };
}

export async function completeMatchAndAdvance({
  eventId,
  matchId,
  scoreA,
  scoreB,
  winnerId,
  updatedBy,
}: {
  eventId: string;
  matchId: string;
  scoreA: number;
  scoreB: number;
  winnerId: string;
  updatedBy: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const match = await prisma.match.findFirst({
    where: { id: matchId, eventId },
    select: {
      id: true,
      stage: true,
      participantAId: true,
      participantBId: true,
      nextMatchId: true,
      nextSlot: true,
      category: { select: { format: true, tournamentFormat: true } },
    },
  });

  if (!match) {
    return { ok: false, error: "Pertandingan tidak ditemukan." };
  }
  const guard = assertKnockoutMatch(match);
  if (!guard.ok) return guard;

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
        updatedBy,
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

  revalidateBracketViews(eventId);
  return { ok: true };
}
