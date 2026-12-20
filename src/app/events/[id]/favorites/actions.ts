"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/app/events/actions";
import {
  DEMO_READ_ONLY_ERROR,
  isDemoEventId,
  isDemoUserEmail,
} from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import { prisma } from "@/lib/prisma";

const ALLOWED_SOURCES = new Set(["IG_MANUAL", "TICKET_SUPPORTER"]);

async function assertFavoriteOwner(eventId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Silakan masuk terlebih dahulu." } as const;
  }
  if (isDemoUserEmail(user.email) || isDemoEventId(eventId)) {
    return { error: DEMO_READ_ONLY_ERROR } as const;
  }

  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: { id: true, status: true, paymentStatus: true },
  });

  if (!event) {
    return { error: "Event tidak ditemukan atau akses ditolak." } as const;
  }
  if (!isEventPaymentUnlocked(event)) {
    return {
      error: "Event terkunci sebelum pembayaran disetujui admin.",
    } as const;
  }

  return { ok: true, event } as const;
}

export async function createFavoriteCategoryAction(
  eventId: string,
  data: {
    name: string;
    sourceType: "IG_MANUAL" | "TICKET_SUPPORTER";
    categoryId?: string | null;
    rankEnd?: number;
    closedAt?: string | null;
  }
): Promise<ActionResult<{ id: string }>> {
  const auth = await assertFavoriteOwner(eventId);
  if ("error" in auth) return { ok: false, error: auth.error ?? "Akses ditolak." };

  const name = (data.name ?? "").trim().slice(0, 80);
  if (name.length < 2) {
    return { ok: false, error: "Nama kategori favorit minimal 2 karakter." };
  }

  const sourceType = ALLOWED_SOURCES.has(data.sourceType)
    ? data.sourceType
    : "IG_MANUAL";
  const rankEnd = Math.max(1, Math.min(20, Math.floor(Number(data.rankEnd) || 3)));
  const categoryId = data.categoryId?.trim() || null;

  if (categoryId) {
    const existsCat = await prisma.category.findFirst({
      where: { id: categoryId, eventId },
      select: { id: true },
    });
    if (!existsCat) {
      return { ok: false, error: "Jenjang yang dipilih tidak valid." };
    }
  }

  const closedAtDate = data.closedAt ? new Date(data.closedAt) : null;
  const closedAt =
    closedAtDate && Number.isFinite(closedAtDate.getTime())
      ? closedAtDate
      : null;

  const count = await prisma.favoriteCategory.count({ where: { eventId } });
  const created = await prisma.favoriteCategory.create({
    data: {
      eventId,
      categoryId,
      name,
      sourceType,
      rankEnd,
      closedAt,
      sortOrder: count,
    },
    select: { id: true },
  });

  revalidatePath(`/events/${eventId}/awards`);
  return { ok: true, id: created.id };
}

export async function updateFavoriteCategoryAction(
  eventId: string,
  favoriteCategoryId: string,
  data: {
    name?: string;
    rankEnd?: number;
    closedAt?: string | null;
  }
): Promise<ActionResult> {
  const auth = await assertFavoriteOwner(eventId);
  if ("error" in auth) return { ok: false, error: auth.error ?? "Akses ditolak." };

  const existing = await prisma.favoriteCategory.findFirst({
    where: { id: favoriteCategoryId, eventId },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, error: "Kategori favorit tidak ditemukan." };
  }

  const updateData: {
    name?: string;
    rankEnd?: number;
    closedAt?: Date | null;
  } = {};

  if (data.name !== undefined) {
    const clean = data.name.trim().slice(0, 80);
    if (clean.length < 2) {
      return { ok: false, error: "Nama kategori favorit minimal 2 karakter." };
    }
    updateData.name = clean;
  }
  if (data.rankEnd !== undefined) {
    updateData.rankEnd = Math.max(
      1,
      Math.min(20, Math.floor(Number(data.rankEnd) || 3))
    );
  }
  if (data.closedAt !== undefined) {
    if (!data.closedAt) {
      updateData.closedAt = null;
    } else {
      const parsed = new Date(data.closedAt);
      updateData.closedAt = Number.isFinite(parsed.getTime()) ? parsed : null;
    }
  }

  await prisma.favoriteCategory.update({
    where: { id: favoriteCategoryId },
    data: updateData,
  });

  revalidatePath(`/events/${eventId}/awards`);
  return { ok: true };
}

export async function deleteFavoriteCategoryAction(
  eventId: string,
  favoriteCategoryId: string
): Promise<ActionResult> {
  const auth = await assertFavoriteOwner(eventId);
  if ("error" in auth) return { ok: false, error: auth.error ?? "Akses ditolak." };

  const existing = await prisma.favoriteCategory.findFirst({
    where: { id: favoriteCategoryId, eventId },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, error: "Kategori favorit tidak ditemukan." };
  }

  await prisma.favoriteCategory.delete({ where: { id: favoriteCategoryId } });
  revalidatePath(`/events/${eventId}/awards`);
  return { ok: true };
}

function sanitizePostUrl(raw: string | null | undefined): string | null {
  const val = (raw ?? "").trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) return val.slice(0, 500);
  return null;
}

export async function saveFavoriteEntriesAction(
  eventId: string,
  favoriteCategoryId: string,
  entries: { participantId: string; count: number; postUrl?: string | null }[]
): Promise<ActionResult<{ savedCount: number }>> {
  const auth = await assertFavoriteOwner(eventId);
  if ("error" in auth) return { ok: false, error: auth.error ?? "Akses ditolak." };

  const favCat = await prisma.favoriteCategory.findFirst({
    where: { id: favoriteCategoryId, eventId },
    select: { id: true, sourceType: true, categoryId: true },
  });
  if (!favCat) {
    return { ok: false, error: "Kategori favorit tidak ditemukan." };
  }
  if (favCat.sourceType !== "IG_MANUAL") {
    return {
      ok: false,
      error: "Kategori otomatis dari Tiket Suporter tidak perlu diisi manual.",
    };
  }

  const validParticipants = await prisma.participant.findMany({
    where: {
      eventId,
      ...(favCat.categoryId ? { categoryId: favCat.categoryId } : {}),
    },
    select: { id: true },
  });
  const validSet = new Set(validParticipants.map((p) => p.id));

  const cleanEntries = entries
    .filter((e) => validSet.has(e.participantId))
    .map((e) => ({
      participantId: e.participantId,
      count: Math.max(0, Math.floor(Number(e.count) || 0)),
      postUrl: sanitizePostUrl(e.postUrl),
    }));

  await prisma.$transaction(
    cleanEntries.map((item) =>
      prisma.favoriteEntry.upsert({
        where: {
          favoriteCategoryId_participantId: {
            favoriteCategoryId,
            participantId: item.participantId,
          },
        },
        update: { count: item.count, postUrl: item.postUrl },
        create: {
          favoriteCategoryId,
          participantId: item.participantId,
          count: item.count,
          postUrl: item.postUrl,
        },
      })
    )
  );

  revalidatePath(`/events/${eventId}/awards`);
  return { ok: true, savedCount: cleanEntries.length };
}
