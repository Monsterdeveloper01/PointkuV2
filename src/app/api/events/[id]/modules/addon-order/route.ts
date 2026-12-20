import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  DEMO_READ_ONLY_ERROR,
  isDemoEventId,
  isDemoUserEmail,
} from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { calculateCartTotal } from "@/core/cart";
import {
  MAX_PAYMENT_PROOF_BYTES,
  isAllowedUploadMeta,
} from "@/core/payments/config";
import { savePaymentProofFile } from "@/core/payments/storage";
import {
  checkRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { prisma } from "@/lib/prisma";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const ip = await getRequestClientIp();
  const limitKey = `addon-payment-upload:${user.id}:${ip}`;
  const limitCheck = checkRateLimit(limitKey, 10);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan upload. Silakan tunggu ${formatWaitTime(limitCheck.retryAfterSeconds)}.`,
      },
      { status: 429 }
    );
  }
  recordRateLimitHit(limitKey, FIFTEEN_MINUTES_MS);

  const { id } = await context.params;
  if (isDemoUserEmail(user.email) || isDemoEventId(id)) {
    return NextResponse.json(
      { error: DEMO_READ_ONLY_ERROR },
      { status: 403 }
    );
  }
  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      modules: { select: { moduleId: true } },
    },
  });

  if (!event) {
    return NextResponse.json(
      { error: "Event tidak ditemukan atau akses ditolak." },
      { status: 404 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format upload tidak valid." },
      { status: 400 }
    );
  }

  const moduleIdsRaw = formData.get("moduleIds");
  let moduleIds: string[] = [];
  if (typeof moduleIdsRaw === "string") {
    try {
      const parsed = JSON.parse(moduleIdsRaw);
      if (Array.isArray(parsed)) {
        moduleIds = Array.from(
          new Set(
            parsed
              .filter((v): v is string => typeof v === "string")
              .map((v) => v.trim())
              .filter(Boolean)
          )
        );
      }
    } catch {
      moduleIds = [];
    }
  }

  if (moduleIds.length === 0) {
    return NextResponse.json(
      { error: "Pilih minimal 1 modul tambahan." },
      { status: 400 }
    );
  }

  const senderNameRaw = formData.get("senderName");
  const senderName =
    typeof senderNameRaw === "string" ? senderNameRaw.trim().slice(0, 100) : "";

  if (senderName.length < 2) {
    return NextResponse.json(
      { error: "Nama pengirim rekening wajib diisi." },
      { status: 400 }
    );
  }

  const activeSet = new Set(event.modules.map((m) => m.moduleId));
  const candidateModules = await prisma.module.findMany({
    where: {
      id: { in: moduleIds },
      isActive: true,
      comingSoon: false,
    },
    select: { id: true, name: true, price: true },
  });

  const toOrder = candidateModules.filter((m) => !activeSet.has(m.id));
  if (toOrder.length === 0) {
    return NextResponse.json(
      { error: "Semua modul yang dipilih sudah aktif pada event ini." },
      { status: 400 }
    );
  }

  const file = formData.get("proof");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih file gambar bukti transfer terlebih dahulu." },
      { status: 400 }
    );
  }

  if (!isAllowedUploadMeta(file.name, file.type)) {
    return NextResponse.json(
      {
        error:
          "Ekstensi atau tipe file tidak diizinkan. Gunakan hanya PNG, JPG/JPEG, atau WEBP.",
      },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_PAYMENT_PROOF_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file bukti transfer maksimal 5 MB." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const saved = await savePaymentProofFile(`addon-${event.id}`, bytes);
  if ("error" in saved) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  const totalPrice = calculateCartTotal(toOrder);

  const created = await prisma.moduleAddonOrder.create({
    data: {
      eventId: event.id,
      userId: user.id,
      moduleIds: toOrder.map((m) => m.id),
      moduleNames: toOrder.map((m) => m.name),
      totalPrice,
      paymentStatus: "PENDING",
      proofPath: saved.filename,
      senderName,
      uploadedAt: new Date(),
    },
    select: { id: true, paymentStatus: true, totalPrice: true },
  });

  revalidatePath(`/events/${event.id}/modules/add`);
  revalidatePath("/pk-ops-9f4k2m7q");

  return NextResponse.json({
    ok: true,
    orderId: created.id,
    paymentStatus: created.paymentStatus,
    totalPrice: created.totalPrice,
  });
}
