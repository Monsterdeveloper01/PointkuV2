"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import {
  DEMO_READ_ONLY_ERROR,
  isDemoEventId,
  isDemoUserEmail,
} from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { isEventResetEnabled } from "@/core/events/feature-flags";
import {
  checkRateLimit,
  clearRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { prisma } from "@/lib/prisma";

const REQUIRED_CONFIRMATION_PHRASE = "Saya menghapus data ini dengan sadar";
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export async function resetEventDataAction(input: {
  eventId: string;
  password: string;
  confirmationText: string;
}): Promise<
  ActionResult<{
    deletedTotal: number;
  }>
> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Sesi login telah berakhir. Silakan login ulang." };
  }
  if (isDemoUserEmail(user.email) || isDemoEventId(input.eventId)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  if (!isEventResetEnabled()) {
    return {
      ok: false,
      error: "Fitur Bersihkan Semua Data sedang dinonaktifkan oleh administrator.",
    };
  }

  const eventId = input.eventId.trim();
  const password = input.password;
  const confirmationText = input.confirmationText.trim();

  if (!eventId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  if (confirmationText !== REQUIRED_CONFIRMATION_PHRASE) {
    return {
      ok: false,
      error: `Ketik kalimat konfirmasi dengan tepat: "${REQUIRED_CONFIRMATION_PHRASE}"`,
    };
  }

  if (!password) {
    return { ok: false, error: "Password akun wajib diisi untuk otorisasi." };
  }

  const ip = await getRequestClientIp();
  const limitKey = `event-reset:${ip}:${user.id}`;
  const limitCheck = checkRateLimit(limitKey, 5);
  if (!limitCheck.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan otorisasi gagal. Tunggu ${formatWaitTime(limitCheck.retryAfterSeconds)}.`,
    };
  }

  try {
    const [dbUser, event] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, name: true, email: true, passwordHash: true },
      }),
      prisma.event.findFirst({
        where: {
          id: eventId,
          OR: [{ userId: user.id }, { userId: null }],
        },
        select: { id: true, title: true },
      }),
    ]);

    if (!dbUser || !event) {
      return { ok: false, error: "Event tidak ditemukan atau akses ditolak." };
    }

    const passwordValid = await bcrypt.compare(password, dbUser.passwordHash);
    if (!passwordValid) {
      recordRateLimitHit(limitKey, FIFTEEN_MINUTES_MS);
      return {
        ok: false,
        error: "Password otorisasi tidak sesuai.",
      };
    }

    clearRateLimit(limitKey);

    const summary = await prisma.$transaction(async (tx) => {
      const [
        scoresCount,
        penaltyLogsCount,
        matchesCount,
        participantsCount,
        penaltyRulesCount,
        awardRulesCount,
        certificateTemplatesCount,
        judgesCount,
        categoriesCount,
      ] = await Promise.all([
        tx.score.count({ where: { eventId: event.id } }),
        tx.penaltyLog.count({ where: { eventId: event.id } }),
        tx.match.count({ where: { eventId: event.id } }),
        tx.participant.count({ where: { eventId: event.id } }),
        tx.penaltyRule.count({ where: { eventId: event.id } }),
        tx.awardRule.count({ where: { eventId: event.id } }),
        tx.certificateTemplate.count({ where: { eventId: event.id } }),
        tx.judge.count({ where: { eventId: event.id } }),
        tx.category.count({ where: { eventId: event.id } }),
      ]);

      // Delete operational rows in safe FK order
      await tx.score.deleteMany({ where: { eventId: event.id } });
      await tx.penaltyLog.deleteMany({ where: { eventId: event.id } });
      await tx.match.deleteMany({ where: { eventId: event.id } });
      await tx.participant.deleteMany({ where: { eventId: event.id } });
      await tx.penaltyRule.deleteMany({ where: { eventId: event.id } });
      await tx.awardRule.deleteMany({ where: { eventId: event.id } });
      await tx.certificateTemplate.deleteMany({ where: { eventId: event.id } });
      await tx.judge.deleteMany({ where: { eventId: event.id } });
      await tx.category.deleteMany({ where: { eventId: event.id } });

      // Clear rubric config JSON inside EventModule while preserving purchased modules
      await tx.eventModule.updateMany({
        where: { eventId: event.id, module: { slug: "rubric" } },
        data: { config: {} },
      });

      const counts = {
        scores: scoresCount,
        penaltyLogs: penaltyLogsCount,
        matches: matchesCount,
        participants: participantsCount,
        penaltyRules: penaltyRulesCount,
        awardRules: awardRulesCount,
        certificateTemplates: certificateTemplatesCount,
        judges: judgesCount,
        categories: categoriesCount,
      };

      await tx.eventResetLog.create({
        data: {
          eventId: event.id,
          eventTitle: event.title,
          userId: dbUser.id,
          userName: dbUser.name,
          userEmail: dbUser.email,
          summary: counts,
          ipAddress: ip !== "unknown" ? ip : null,
        },
      });

      return counts;
    });

    const deletedTotal = Object.values(summary).reduce((a, b) => a + b, 0);

    revalidatePath("/dashboard");
    revalidatePath(`/events/${event.id}`);
    revalidatePath(`/events/${event.id}/categories`);
    revalidatePath(`/events/${event.id}/participants`);
    revalidatePath(`/events/${event.id}/judges`);
    revalidatePath(`/events/${event.id}/rubric`);
    revalidatePath(`/events/${event.id}/penalties`);
    revalidatePath(`/events/${event.id}/bracket`);
    revalidatePath(`/events/${event.id}/awards`);
    revalidatePath(`/events/${event.id}/certificates`);
    revalidatePath(`/events/${event.id}/reports`);
    revalidatePath(`/events/${event.id}/live-recap`);
    revalidatePath(`/events/${event.id}/leaderboard`);
    revalidatePath("/pk-ops-9f4k2m7q");
    revalidatePath("/juri");
    revalidatePath("/leaderboard");

    return { ok: true, deletedTotal };
  } catch (error) {
    console.error("resetEventDataAction error:", error);
    return {
      ok: false,
      error: "Gagal membersihkan data event. Silakan coba lagi.",
    };
  }
}
