import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/core/auth/session";
import {
  MAX_PAYMENT_PROOF_BYTES,
  isAllowedUploadMeta,
} from "@/core/payments/config";
import {
  removePaymentProofFile,
  savePaymentProofFile,
} from "@/core/payments/storage";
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
  const uploadLimitKey = `payment-upload:${user.id}:${ip}`;
  const limitCheck = checkRateLimit(uploadLimitKey, 10);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan upload. Silakan tunggu ${formatWaitTime(limitCheck.retryAfterSeconds)}.`,
      },
      { status: 429 }
    );
  }
  recordRateLimitHit(uploadLimitKey, FIFTEEN_MINUTES_MS);

  const { id } = await context.params;
  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      status: true,
      paymentStatus: true,
      paymentProofPath: true,
    },
  });

  if (!event) {
    return NextResponse.json(
      { error: "Event tidak ditemukan atau akses ditolak." },
      { status: 404 }
    );
  }

  if (event.paymentStatus === "APPROVED" && event.status === "ACTIVE") {
    return NextResponse.json(
      { error: "Pembayaran event ini sudah disetujui dan aktif." },
      { status: 400 }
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

  const file = formData.get("proof");
  const senderNameRaw = formData.get("senderName");
  const senderName =
    typeof senderNameRaw === "string" ? senderNameRaw.trim().slice(0, 100) : "";

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih file gambar bukti pembayaran terlebih dahulu." },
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
      { error: "Ukuran file bukti pembayaran maksimal 5 MB." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const saved = await savePaymentProofFile(event.id, bytes);
  if ("error" in saved) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  const oldPath = event.paymentProofPath;

  await prisma.event.update({
    where: { id: event.id },
    data: {
      paymentStatus: "PENDING",
      paymentProofPath: saved.filename,
      paymentSenderName: senderName || null,
      paymentUploadedAt: new Date(),
      paymentRejectReason: null,
      status: event.status === "ACTIVE" ? "ACTIVE" : "DRAFT",
    },
  });

  if (oldPath && oldPath !== saved.filename) {
    await removePaymentProofFile(oldPath);
  }

  revalidatePath("/dashboard");
  revalidatePath(`/events/${event.id}`);
  revalidatePath(`/events/${event.id}/payment`);
  revalidatePath("/pk-ops-9f4k2m7q");

  return NextResponse.json({
    ok: true,
    paymentStatus: "PENDING",
  });
}
