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
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_BRACKET_CONFIG } from "@/modules/bracket";
import { DEFAULT_LEADERBOARD_CONFIG } from "@/modules/leaderboard";
import { DEFAULT_EVENT_RUBRIC_CONFIG } from "@/modules/rubric";

function getDefaultModuleConfig(slug: string): Prisma.InputJsonValue {
  if (slug === "rubric") {
    return DEFAULT_EVENT_RUBRIC_CONFIG as unknown as Prisma.InputJsonValue;
  }
  if (slug === "leaderboard") {
    return DEFAULT_LEADERBOARD_CONFIG as unknown as Prisma.InputJsonValue;
  }
  if (slug === "bracket") {
    return DEFAULT_BRACKET_CONFIG as unknown as Prisma.InputJsonValue;
  }
  return {};
}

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

export async function approveAddonOrderAction(
  orderId: string
): Promise<AdminActionResult> {
  if (!(await isAdminAuthenticated())) {
    return { ok: false, error: "Akses admin diperlukan." };
  }

  const cleanOrderId = orderId.trim();
  if (!cleanOrderId) return { ok: false, error: "ID pengajuan tidak valid." };

  try {
    const order = await prisma.moduleAddonOrder.findUnique({
      where: { id: cleanOrderId },
      select: {
        id: true,
        eventId: true,
        moduleIds: true,
        paymentStatus: true,
      },
    });

    if (!order) {
      return { ok: false, error: "Pengajuan add-on tidak ditemukan." };
    }
    if (order.paymentStatus === "APPROVED") {
      return { ok: true };
    }

    const candidateModules = await prisma.module.findMany({
      where: { id: { in: order.moduleIds }, isActive: true },
      select: { id: true, slug: true, price: true },
    });

    await prisma.$transaction(async (tx) => {
      const existing = await tx.eventModule.findMany({
        where: { eventId: order.eventId },
        select: { moduleId: true },
      });
      const existingSet = new Set(existing.map((e) => e.moduleId));
      const toAdd = candidateModules.filter((m) => !existingSet.has(m.id));

      if (toAdd.length > 0) {
        await tx.eventModule.createMany({
          data: toAdd.map((m) => ({
            eventId: order.eventId,
            moduleId: m.id,
            config: getDefaultModuleConfig(m.slug),
          })),
          skipDuplicates: true,
        });

        const addedPrice = toAdd.reduce((sum, m) => sum + m.price, 0);
        await tx.event.update({
          where: { id: order.eventId },
          data: { totalPrice: { increment: addedPrice } },
        });
      }

      await tx.moduleAddonOrder.update({
        where: { id: order.id },
        data: {
          paymentStatus: "APPROVED",
          reviewedAt: new Date(),
          rejectReason: null,
        },
      });
    });

    revalidatePath("/pk-ops-9f4k2m7q");
    revalidatePath("/dashboard");
    revalidatePath(`/events/${order.eventId}`);
    revalidatePath(`/events/${order.eventId}/modules/add`);
    revalidatePath(`/events/${order.eventId}/bracket`);
    revalidatePath(`/events/${order.eventId}/certificates`);
    revalidatePath(`/events/${order.eventId}/leaderboard`);
    revalidatePath("/juri");
    return { ok: true };
  } catch (error) {
    console.error("approveAddonOrderAction error:", error);
    return { ok: false, error: "Gagal menyetujui add-on modul." };
  }
}

export async function rejectAddonOrderAction(
  orderId: string,
  reason: string
): Promise<AdminActionResult> {
  if (!(await isAdminAuthenticated())) {
    return { ok: false, error: "Akses admin diperlukan." };
  }

  const cleanOrderId = orderId.trim();
  if (!cleanOrderId) return { ok: false, error: "ID pengajuan tidak valid." };

  const cleanReason = reason.trim().slice(0, 300);

  try {
    const order = await prisma.moduleAddonOrder.update({
      where: { id: cleanOrderId },
      data: {
        paymentStatus: "REJECTED",
        reviewedAt: new Date(),
        rejectReason: cleanReason || "Bukti transfer add-on tidak valid.",
      },
      select: { eventId: true },
    });

    revalidatePath("/pk-ops-9f4k2m7q");
    revalidatePath(`/events/${order.eventId}/modules/add`);
    return { ok: true };
  } catch (error) {
    console.error("rejectAddonOrderAction error:", error);
    return { ok: false, error: "Gagal menolak pengajuan add-on." };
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
