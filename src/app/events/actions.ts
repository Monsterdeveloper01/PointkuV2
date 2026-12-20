"use server";

import { revalidatePath } from "next/cache";
import { DEMO_READ_ONLY_ERROR, isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { calculateCartTotal } from "@/core/cart";
import {
  computeDataPurgeAt,
  normalizeRetentionMonths,
} from "@/core/events/retention";
import {
  generateJudgePin,
  validateCreateEventInput,
} from "@/core/events/validation";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_BRACKET_CONFIG } from "@/modules/bracket";
import { DEFAULT_LEADERBOARD_CONFIG } from "@/modules/leaderboard";
import { DEFAULT_EVENT_RUBRIC_CONFIG } from "@/modules/rubric";

export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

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

async function generateUniqueJudgePin(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateJudgePin(6);
    const existing = await prisma.event.findFirst({
      where: { judgePin: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new Error("Gagal membuat kode PIN juri unik. Coba lagi.");
}

export async function createEventAction(input: {
  title: string;
  description?: string;
  eventDate?: string;
  eventEndDate?: string;
  retentionMonths?: number;
  moduleIds: string[];
  mode: "draft" | "checkout";
}): Promise<ActionResult<{ eventId: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: "Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.",
    };
  }
  if (isDemoUserEmail(user.email)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const validated = validateCreateEventInput(input);
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  try {
    const selectedModules = await prisma.module.findMany({
      where: {
        isActive: true,
        comingSoon: false,
        OR: [{ id: { in: validated.data.moduleIds } }, { slug: "rubric" }],
      },
      select: {
        id: true,
        slug: true,
        price: true,
      },
    });

    if (selectedModules.length === 0) {
      return {
        ok: false,
        error: "Modul yang dipilih tidak ditemukan atau tidak aktif.",
      };
    }

    const totalPrice = calculateCartTotal(selectedModules);
    const judgePin = await generateUniqueJudgePin();

    let parsedEndDate: Date | null = validated.data.eventDate ?? null;
    if (input.eventEndDate && input.eventEndDate.trim()) {
      const candidateEnd = new Date(input.eventEndDate.trim());
      if (Number.isNaN(candidateEnd.getTime())) {
        return { ok: false, error: "Format tanggal selesai event tidak valid." };
      }
      if (
        validated.data.eventDate &&
        candidateEnd.getTime() < validated.data.eventDate.getTime()
      ) {
        return {
          ok: false,
          error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
        };
      }
      parsedEndDate = candidateEnd;
    }

    const retentionMonths = normalizeRetentionMonths(input.retentionMonths);
    const dataPurgeAt = computeDataPurgeAt(parsedEndDate, retentionMonths);

    const created = await prisma.event.create({
      data: {
        userId: user.id,
        title: validated.data.title,
        description: validated.data.description,
        eventDate: validated.data.eventDate,
        eventEndDate: parsedEndDate,
        retentionMonths,
        dataPurgeAt,
        judgePin,
        status: "DRAFT",
        paymentStatus: "UNPAID",
        totalPrice,
        modules: {
          create: selectedModules.map((mod) => ({
            moduleId: mod.id,
            config: getDefaultModuleConfig(mod.slug),
          })),
        },
      },
      select: { id: true },
    });

    revalidatePath("/");
    revalidatePath("/dashboard");
    return { ok: true, eventId: created.id };
  } catch (error) {
    console.error("createEventAction error:", error);
    return {
      ok: false,
      error: "Gagal menyimpan event ke database. Pastikan PostgreSQL sudah siap.",
    };
  }
}

export async function activateEventAction(
  eventId: string
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Silakan masuk terlebih dahulu." };
  }
  if (isDemoUserEmail(user.email)) {
    return { ok: false, error: DEMO_READ_ONLY_ERROR };
  }

  const cleanId = eventId.trim();
  if (!cleanId) {
    return { ok: false, error: "ID event tidak valid." };
  }

  try {
    const event = await prisma.event.findFirst({
      where: {
        id: cleanId,
        OR: [{ userId: user.id }, { userId: null }],
      },
      select: { id: true, status: true, paymentStatus: true },
    });

    if (!event) {
      return { ok: false, error: "Event tidak ditemukan atau bukan milik Anda." };
    }
    if (event.status === "ACTIVE") {
      return { ok: false, error: "Event sudah aktif." };
    }
    if (event.paymentStatus !== "APPROVED") {
      return {
        ok: false,
        error:
          "Event belum bisa dimulai. Upload bukti pembayaran dan tunggu persetujuan admin terlebih dahulu.",
      };
    }

    await prisma.event.update({
      where: { id: cleanId },
      data: { status: "ACTIVE" },
    });

    revalidatePath("/");
    revalidatePath("/dashboard");
    revalidatePath(`/events/${cleanId}`);
    return { ok: true };
  } catch (error) {
    console.error("activateEventAction error:", error);
    return { ok: false, error: "Gagal mengaktifkan event." };
  }
}
