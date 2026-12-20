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
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  parseCertificateElements,
  type CertificateElement,
  type CertificateTargetType,
} from "@/modules/certificates/types";

async function assertOwnerWithCertificateModule(eventId: string) {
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
        where: { module: { slug: "certificate" } },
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
      error: "Modul E-Sertifikat Otomatis belum aktif pada event ini.",
    };
  }
  return { ok: true as const };
}

function normalizeTargetType(raw: string): CertificateTargetType {
  if (raw === "WINNERS") return "WINNERS";
  if (raw === "PARTICIPANTS") return "PARTICIPANTS";
  return "ALL";
}

export async function saveCertificateTemplateAction(
  eventId: string,
  input: {
    templateId?: string | null;
    name: string;
    categoryId?: string | null;
    targetType: string;
    backgroundUrl: string;
    canvasWidth: number;
    canvasHeight: number;
    elements: CertificateElement[];
  }
): Promise<ActionResult<{ templateId: string }>> {
  const cleanEventId = eventId.trim();
  const cleanName = input.name.trim();
  const cleanBg = input.backgroundUrl.trim();
  if (!cleanEventId || cleanName.length < 2 || cleanName.length > 100) {
    return { ok: false, error: "Nama template harus 2–100 karakter." };
  }
  if (!cleanBg) {
    return { ok: false, error: "Upload gambar template terlebih dahulu." };
  }

  const width = Math.max(200, Math.min(8000, Math.round(Number(input.canvasWidth) || 1920)));
  const height = Math.max(200, Math.min(8000, Math.round(Number(input.canvasHeight) || 1357)));
  const elements = parseCertificateElements(input.elements);
  const targetType = normalizeTargetType(input.targetType);
  const categoryId = input.categoryId?.trim() || null;

  try {
    const auth = await assertOwnerWithCertificateModule(cleanEventId);
    if (!auth.ok) return auth;

    if (input.templateId?.trim()) {
      const updated = await prisma.certificateTemplate.updateMany({
        where: { id: input.templateId.trim(), eventId: cleanEventId },
        data: {
          name: cleanName,
          categoryId,
          targetType,
          backgroundUrl: cleanBg,
          canvasWidth: width,
          canvasHeight: height,
          elements: elements as unknown as Prisma.InputJsonValue,
        },
      });
      if (updated.count === 0) {
        return { ok: false, error: "Template tidak ditemukan." };
      }
      revalidatePath(`/events/${cleanEventId}/certificates`);
      return { ok: true, templateId: input.templateId.trim() };
    }

    const created = await prisma.certificateTemplate.create({
      data: {
        eventId: cleanEventId,
        name: cleanName,
        categoryId,
        targetType,
        backgroundUrl: cleanBg,
        canvasWidth: width,
        canvasHeight: height,
        elements: elements as unknown as Prisma.InputJsonValue,
      },
      select: { id: true },
    });

    revalidatePath(`/events/${cleanEventId}/certificates`);
    return { ok: true, templateId: created.id };
  } catch (error) {
    console.error("saveCertificateTemplateAction error:", error);
    return { ok: false, error: "Gagal menyimpan template sertifikat." };
  }
}

export async function deleteCertificateTemplateAction(
  eventId: string,
  templateId: string
): Promise<ActionResult> {
  const cleanEventId = eventId.trim();
  const cleanId = templateId.trim();
  if (!cleanEventId || !cleanId) {
    return { ok: false, error: "Parameter template tidak valid." };
  }

  try {
    const auth = await assertOwnerWithCertificateModule(cleanEventId);
    if (!auth.ok) return auth;

    const deleted = await prisma.certificateTemplate.deleteMany({
      where: { id: cleanId, eventId: cleanEventId },
    });
    if (deleted.count === 0) {
      return { ok: false, error: "Template tidak ditemukan." };
    }

    revalidatePath(`/events/${cleanEventId}/certificates`);
    return { ok: true };
  } catch (error) {
    console.error("deleteCertificateTemplateAction error:", error);
    return { ok: false, error: "Gagal menghapus template sertifikat." };
  }
}
