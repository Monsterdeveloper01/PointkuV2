"use server";

import { revalidatePath } from "next/cache";
import {
  createAdminSession,
  destroyAdminSession,
  isAdminAuthenticated,
  isAdminPasswordConfigured,
  verifyAdminPassword,
} from "@/core/admin/session";
import {
  checkRateLimit,
  clearRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { prisma } from "@/lib/prisma";

export type AdminActionResult = { ok: true } | { ok: false; error: string };

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export async function adminLoginAction(
  password: string
): Promise<AdminActionResult> {
  if (!isAdminPasswordConfigured()) {
    return {
      ok: false,
      error: "ADMIN_PASSWORD belum dikonfigurasi di file .env server.",
    };
  }

  const ip = await getRequestClientIp();
  const limitKey = `admin-login:${ip}`;
  const check = checkRateLimit(limitKey, 5);
  if (!check.allowed) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan login admin. Tunggu ${formatWaitTime(check.retryAfterSeconds)}.`,
    };
  }

  if (!verifyAdminPassword(password.trim())) {
    recordRateLimitHit(limitKey, FIFTEEN_MINUTES_MS);
    return { ok: false, error: "Password admin salah." };
  }

  clearRateLimit(limitKey);
  await createAdminSession();
  revalidatePath("/pk-ops-9f4k2m7q");
  return { ok: true };
}

export async function adminLogoutAction(): Promise<void> {
  await destroyAdminSession();
  revalidatePath("/pk-ops-9f4k2m7q");
}

export async function approveEventPaymentAction(
  eventId: string
): Promise<AdminActionResult> {
  if (!(await isAdminAuthenticated())) {
    return { ok: false, error: "Akses admin diperlukan." };
  }

  const cleanId = eventId.trim();
  if (!cleanId) return { ok: false, error: "ID event tidak valid." };

  try {
    const updated = await prisma.event.updateMany({
      where: { id: cleanId },
      data: {
        paymentStatus: "APPROVED",
        status: "ACTIVE",
        paymentReviewedAt: new Date(),
        paymentRejectReason: null,
      },
    });

    if (updated.count === 0) {
      return { ok: false, error: "Event tidak ditemukan." };
    }

    revalidatePath("/pk-ops-9f4k2m7q");
    revalidatePath("/dashboard");
    revalidatePath(`/events/${cleanId}`);
    revalidatePath(`/events/${cleanId}/payment`);
    revalidatePath("/leaderboard");
    return { ok: true };
  } catch (error) {
    console.error("approveEventPaymentAction error:", error);
    return { ok: false, error: "Gagal menyetujui pembayaran event." };
  }
}

export async function rejectEventPaymentAction(
  eventId: string,
  reason: string
): Promise<AdminActionResult> {
  if (!(await isAdminAuthenticated())) {
    return { ok: false, error: "Akses admin diperlukan." };
  }

  const cleanId = eventId.trim();
  if (!cleanId) return { ok: false, error: "ID event tidak valid." };

  const cleanReason = reason.trim().slice(0, 300);

  try {
    const updated = await prisma.event.updateMany({
      where: { id: cleanId },
      data: {
        paymentStatus: "REJECTED",
        status: "DRAFT",
        paymentReviewedAt: new Date(),
        paymentRejectReason: cleanReason || "Bukti pembayaran tidak valid.",
      },
    });

    if (updated.count === 0) {
      return { ok: false, error: "Event tidak ditemukan." };
    }

    revalidatePath("/pk-ops-9f4k2m7q");
    revalidatePath("/dashboard");
    revalidatePath(`/events/${cleanId}`);
    revalidatePath(`/events/${cleanId}/payment`);
    return { ok: true };
  } catch (error) {
    console.error("rejectEventPaymentAction error:", error);
    return { ok: false, error: "Gagal menolak pembayaran event." };
  }
}
