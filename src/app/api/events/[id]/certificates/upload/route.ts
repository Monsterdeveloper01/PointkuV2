import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { isAllowedUploadMeta } from "@/core/payments/config";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import {
  checkRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { prisma } from "@/lib/prisma";
import {
  MAX_CERTIFICATE_BG_BYTES,
  saveCertificateBgFile,
} from "@/modules/certificates/storage";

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
  const limitKey = `cert-upload:${user.id}:${ip}`;
  const limitCheck = checkRateLimit(limitKey, 15);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan upload. Tunggu ${formatWaitTime(limitCheck.retryAfterSeconds)}.`,
      },
      { status: 429 }
    );
  }
  recordRateLimitHit(limitKey, FIFTEEN_MINUTES_MS);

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
      modules: {
        where: { module: { slug: "certificate" } },
        take: 1,
        select: { id: true },
      },
    },
  });

  if (!event) {
    return NextResponse.json(
      { error: "Event tidak ditemukan atau akses ditolak." },
      { status: 404 }
    );
  }

  if (!isEventPaymentUnlocked(event)) {
    return NextResponse.json(
      { error: "Event terkunci sebelum pembayaran disetujui admin." },
      { status: 403 }
    );
  }

  if (event.modules.length === 0) {
    return NextResponse.json(
      { error: "Modul E-Sertifikat Otomatis belum aktif pada event ini." },
      { status: 403 }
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

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Pilih file gambar template terlebih dahulu." },
      { status: 400 }
    );
  }

  if (!isAllowedUploadMeta(file.name, file.type)) {
    return NextResponse.json(
      { error: "Gunakan file gambar PNG, JPG/JPEG, atau WEBP." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_CERTIFICATE_BG_BYTES) {
    return NextResponse.json(
      { error: "Ukuran gambar template maksimal 8 MB." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const saved = await saveCertificateBgFile(event.id, bytes);
  if ("error" in saved) {
    return NextResponse.json({ error: saved.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    filename: saved.filename,
    backgroundUrl: `/api/events/${event.id}/certificates/image/${saved.filename}`,
    canvasWidth: saved.width,
    canvasHeight: saved.height,
  });
}
