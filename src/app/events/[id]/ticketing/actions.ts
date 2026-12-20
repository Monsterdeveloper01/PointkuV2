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
  TICKET_MODULE_SLUG,
  generateTicketCode,
  generateTicketToken,
  parseOrderItemsSummary,
} from "@/modules/ticketing";

const ALLOWED_PROTEST_STATUSES = new Set([
  "PENDING",
  "IN_REVIEW",
  "ACCEPTED",
  "REJECTED",
]);

function revalidateTicketingPaths(eventId: string) {
  revalidatePath(`/events/${eventId}/ticketing`);
  revalidatePath(`/events/${eventId}/protests`);
}

async function assertTicketingOwner(
  rawEventId: string
): Promise<{ ok: true; eventId: string } | { ok: false; error: string }> {
  const eventId = rawEventId.trim();
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Silakan login terlebih dahulu." };
  }
  if (isDemoUserEmail(user.email) || isDemoEventId(eventId)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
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
        select: {
          module: { select: { slug: true } },
        },
      },
    },
  });

  if (!event) {
    return { ok: false, error: "Event tidak ditemukan atau akses ditolak." };
  }
  if (!isEventPaymentUnlocked(event)) {
    return { ok: false, error: PAYMENT_LOCKED_ERROR };
  }

  const hasModule = event.modules.some(
    (m) => m.module.slug === TICKET_MODULE_SLUG
  );
  if (!hasModule) {
    return {
      ok: false,
      error: "Modul Tiket Suporter, QR Gate & Kotak Protes belum aktif pada event ini.",
    };
  }

  return { ok: true, eventId: event.id };
}

export async function saveTicketingSettingsAction(
  eventId: string,
  data: {
    isTicketingEnabled: boolean;
    ticketPaymentInfo?: string | null;
    ticketQrisUrl?: string | null;
    enableSupporterSchoolVote: boolean;
  }
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  try {
    await prisma.event.update({
      where: { id: guard.eventId },
      data: {
        isTicketingEnabled: Boolean(data.isTicketingEnabled),
        ticketPaymentInfo: data.ticketPaymentInfo?.trim() || null,
        ticketQrisUrl: data.ticketQrisUrl?.trim() || null,
        enableSupporterSchoolVote: Boolean(data.enableSupporterSchoolVote),
      },
    });
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("saveTicketingSettingsAction error:", error);
    return { ok: false, error: "Gagal menyimpan pengaturan tiket." };
  }
}

export async function createTicketTierAction(
  eventId: string,
  data: {
    name: string;
    price: number;
    quota: number;
    isActive?: boolean;
  }
): Promise<ActionResult<{ tierId: string }>> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  const name = data.name.trim();
  const price = Math.max(0, Math.floor(Number(data.price) || 0));
  const quota = Math.floor(Number(data.quota) || 0);

  if (!name) {
    return { ok: false, error: "Nama jenis tiket wajib diisi." };
  }
  if (quota <= 0) {
    return { ok: false, error: "Kuota tiket minimal 1." };
  }

  try {
    const tier = await prisma.ticketTier.create({
      data: {
        eventId: guard.eventId,
        name,
        price,
        quota,
        isActive: data.isActive ?? true,
      },
      select: { id: true },
    });
    revalidateTicketingPaths(guard.eventId);
    return { ok: true, tierId: tier.id };
  } catch (error) {
    console.error("createTicketTierAction error:", error);
    return { ok: false, error: "Gagal membuat jenis tiket." };
  }
}

export async function updateTicketTierAction(
  eventId: string,
  tierId: string,
  data: {
    name?: string;
    price?: number;
    quota?: number;
    isActive?: boolean;
  }
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  const existing = await prisma.ticketTier.findFirst({
    where: { id: tierId.trim(), eventId: guard.eventId },
    select: { id: true, soldCount: true },
  });
  if (!existing) {
    return { ok: false, error: "Jenis tiket tidak ditemukan." };
  }

  const updateData: {
    name?: string;
    price?: number;
    quota?: number;
    isActive?: boolean;
  } = {};

  if (data.name !== undefined) {
    const trimmed = data.name.trim();
    if (!trimmed) {
      return { ok: false, error: "Nama jenis tiket tidak boleh kosong." };
    }
    updateData.name = trimmed;
  }
  if (data.price !== undefined) {
    updateData.price = Math.max(0, Math.floor(Number(data.price) || 0));
  }
  if (data.quota !== undefined) {
    const quota = Math.floor(Number(data.quota) || 0);
    if (quota < existing.soldCount) {
      return {
        ok: false,
        error: `Kuota tidak boleh kurang dari tiket yang sudah terjual (${existing.soldCount}).`,
      };
    }
    if (quota <= 0) {
      return { ok: false, error: "Kuota tiket minimal 1." };
    }
    updateData.quota = quota;
  }
  if (data.isActive !== undefined) {
    updateData.isActive = Boolean(data.isActive);
  }

  try {
    await prisma.ticketTier.update({
      where: { id: existing.id },
      data: updateData,
    });
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("updateTicketTierAction error:", error);
    return { ok: false, error: "Gagal memperbarui jenis tiket." };
  }
}

export async function deleteTicketTierAction(
  eventId: string,
  tierId: string
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  const existing = await prisma.ticketTier.findFirst({
    where: { id: tierId.trim(), eventId: guard.eventId },
    select: {
      id: true,
      soldCount: true,
      _count: { select: { ticketItems: true } },
    },
  });
  if (!existing) {
    return { ok: false, error: "Jenis tiket tidak ditemukan." };
  }
  if (existing.soldCount > 0 || existing._count.ticketItems > 0) {
    return {
      ok: false,
      error: "Jenis tiket yang sudah terjual tidak dapat dihapus. Nonaktifkan saja.",
    };
  }

  try {
    await prisma.ticketTier.delete({ where: { id: existing.id } });
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("deleteTicketTierAction error:", error);
    return { ok: false, error: "Gagal menghapus jenis tiket." };
  }
}

export async function approveTicketOrderAction(
  eventId: string,
  orderId: string
): Promise<ActionResult<{ createdCount: number }>> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.ticketOrder.findFirst({
        where: { id: orderId.trim(), eventId: guard.eventId },
        select: { id: true, status: true, itemsSummary: true },
      });
      if (!order) {
        return { ok: false as const, error: "Pesanan tiket tidak ditemukan." };
      }
      if (order.status !== "PENDING") {
        return {
          ok: false as const,
          error: "Pesanan ini sudah diproses sebelumnya.",
        };
      }

      const summary = parseOrderItemsSummary(order.itemsSummary);
      if (summary.length === 0) {
        return {
          ok: false as const,
          error: "Data item pesanan tidak valid.",
        };
      }

      // Atomic transition PENDING -> APPROVED inside transaction
      const claimed = await tx.ticketOrder.updateMany({
        where: {
          id: order.id,
          eventId: guard.eventId,
          status: "PENDING",
        },
        data: {
          status: "APPROVED",
          rejectionReason: null,
          reviewedAt: new Date(),
        },
      });
      if (claimed.count === 0) {
        return {
          ok: false as const,
          error: "Pesanan ini sudah diproses oleh sesi lain.",
        };
      }

      const usedCodes = new Set<string>();
      const ticketRows: Array<{
        orderId: string;
        eventId: string;
        tierId: string;
        ticketToken: string;
        ticketCode: string;
        status: string;
      }> = [];

      for (const item of summary) {
        const tier = await tx.ticketTier.findFirst({
          where: { id: item.tierId, eventId: guard.eventId },
          select: { id: true, name: true, quota: true, soldCount: true },
        });
        if (!tier) {
          throw new Error(`Jenis tiket "${item.tierName}" tidak ditemukan.`);
        }

        const updatedTier = await tx.ticketTier.updateMany({
          where: {
            id: tier.id,
            eventId: guard.eventId,
            soldCount: { lte: tier.quota - item.qty },
          },
          data: {
            soldCount: { increment: item.qty },
          },
        });
        if (updatedTier.count === 0) {
          throw new Error(
            `Kuota tiket "${tier.name}" tidak mencukupi untuk menyetujui pesanan ini.`
          );
        }

        for (let i = 0; i < item.qty; i++) {
          let code = generateTicketCode();
          while (usedCodes.has(code)) {
            code = generateTicketCode();
          }
          usedCodes.add(code);
          ticketRows.push({
            orderId: order.id,
            eventId: guard.eventId,
            tierId: tier.id,
            ticketToken: generateTicketToken(),
            ticketCode: code,
            status: "ACTIVE",
          });
        }
      }

      await tx.ticketItem.createMany({ data: ticketRows });
      return { ok: true as const, createdCount: ticketRows.length };
    });

    if (!result.ok) return result;
    revalidateTicketingPaths(guard.eventId);
    return result;
  } catch (error) {
    console.error("approveTicketOrderAction error:", error);
    const msg =
      error instanceof Error && error.message
        ? error.message
        : "Gagal menyetujui pesanan tiket.";
    return { ok: false, error: msg };
  }
}

export async function rejectTicketOrderAction(
  eventId: string,
  orderId: string,
  reason?: string
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  try {
    const updated = await prisma.ticketOrder.updateMany({
      where: {
        id: orderId.trim(),
        eventId: guard.eventId,
        status: "PENDING",
      },
      data: {
        status: "REJECTED",
        rejectionReason: reason?.trim() || null,
        reviewedAt: new Date(),
      },
    });
    if (updated.count === 0) {
      return {
        ok: false,
        error: "Pesanan tidak ditemukan atau sudah diproses sebelumnya.",
      };
    }
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("rejectTicketOrderAction error:", error);
    return { ok: false, error: "Gagal menolak pesanan tiket." };
  }
}

export async function voidTicketItemAction(
  eventId: string,
  ticketItemId: string
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  try {
    const item = await prisma.ticketItem.findFirst({
      where: { id: ticketItemId.trim(), eventId: guard.eventId },
      select: { id: true, status: true },
    });
    if (!item) {
      return { ok: false, error: "E-Ticket tidak ditemukan." };
    }
    if (item.status === "VOID") {
      return { ok: false, error: "E-Ticket ini sudah dibatalkan." };
    }

    await prisma.ticketItem.update({
      where: { id: item.id },
      data: { status: "VOID" },
    });
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("voidTicketItemAction error:", error);
    return { ok: false, error: "Gagal membatalkan E-Ticket." };
  }
}

export async function saveProtestSettingsAction(
  eventId: string,
  data: {
    isProtestEnabled: boolean;
    protestDeadlineAt?: string | null;
  }
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  let deadline: Date | null = null;
  if (data.protestDeadlineAt && data.protestDeadlineAt.trim()) {
    const parsed = new Date(data.protestDeadlineAt.trim());
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Format batas waktu protes tidak valid." };
    }
    deadline = parsed;
  }

  try {
    await prisma.event.update({
      where: { id: guard.eventId },
      data: {
        isProtestEnabled: Boolean(data.isProtestEnabled),
        protestDeadlineAt: deadline,
      },
    });
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("saveProtestSettingsAction error:", error);
    return { ok: false, error: "Gagal menyimpan pengaturan kotak protes." };
  }
}

export async function updateProtestTicketAction(
  eventId: string,
  protestId: string,
  data: {
    status: "PENDING" | "IN_REVIEW" | "ACCEPTED" | "REJECTED";
    officialResponse?: string | null;
  }
): Promise<ActionResult> {
  const guard = await assertTicketingOwner(eventId);
  if (!guard.ok) return guard;

  const status = String(data.status ?? "").trim().toUpperCase();
  if (!ALLOWED_PROTEST_STATUSES.has(status)) {
    return { ok: false, error: "Status protes tidak valid." };
  }

  const isResolved = status === "ACCEPTED" || status === "REJECTED";

  try {
    const updated = await prisma.protestTicket.updateMany({
      where: { id: protestId.trim(), eventId: guard.eventId },
      data: {
        status,
        officialResponse:
          data.officialResponse !== undefined
            ? data.officialResponse?.trim() || null
            : undefined,
        resolvedAt: isResolved ? new Date() : null,
      },
    });
    if (updated.count === 0) {
      return { ok: false, error: "Tiket protes tidak ditemukan." };
    }
    revalidateTicketingPaths(guard.eventId);
    return { ok: true };
  } catch (error) {
    console.error("updateProtestTicketAction error:", error);
    return { ok: false, error: "Gagal memperbarui status protes." };
  }
}
