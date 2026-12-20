import { NextResponse } from "next/server";
import { isDemoEventId } from "@/core/auth/demo";
import { isValidRecapTokenFormat } from "@/core/participants/recap-token";
import { isAllowedUploadMeta } from "@/core/payments/config";
import {
  checkRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { prisma } from "@/lib/prisma";
import {
  MAX_TICKET_UPLOAD_BYTES,
  saveTicketingImageFile,
} from "@/modules/ticketing/storage";

export const dynamic = "force-dynamic";

const ALLOWED_PROTEST_CATEGORIES = new Set([
  "SCORE_ERROR",
  "TIME_PENALTY",
  "OTHER",
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token: rawToken } = await context.params;
  const token = rawToken.trim();

  const ip = await getRequestClientIp();
  const protestLimitKey = `protest-submit:${ip}:${token.slice(0, 12)}`;
  const protestLimit = checkRateLimit(protestLimitKey, 6);
  if (!protestLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Terlalu banyak pengajuan protes. Silakan tunggu ${formatWaitTime(protestLimit.retryAfterSeconds)}.`,
      },
      { status: 429 }
    );
  }
  recordRateLimitHit(protestLimitKey, 15 * 60 * 1000);

  if (!isValidRecapTokenFormat(token)) {
    return NextResponse.json(
      { ok: false, error: "Token rekap tidak valid." },
      { status: 400 }
    );
  }

  const participant = await prisma.participant.findUnique({
    where: { recapToken: token },
    select: {
      id: true,
      eventId: true,
      event: {
        select: {
          id: true,
          isProtestEnabled: true,
          protestDeadlineAt: true,
        },
      },
    },
  });

  if (!participant) {
    return NextResponse.json(
      { ok: false, error: "Link rekap peserta tidak ditemukan." },
      { status: 404 }
    );
  }

  if (isDemoEventId(participant.eventId)) {
    return NextResponse.json(
      { ok: false, error: "Mode demo hanya lihat — pengajuan protes dinonaktifkan." },
      { status: 403 }
    );
  }

  if (!participant.event.isProtestEnabled) {
    return NextResponse.json(
      { ok: false, error: "Kotak protes resmi sedang ditutup oleh panitia." },
      { status: 403 }
    );
  }

  if (
    participant.event.protestDeadlineAt &&
    participant.event.protestDeadlineAt.getTime() < Date.now()
  ) {
    return NextResponse.json(
      { ok: false, error: "Batas waktu pengajuan protes sudah berakhir." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const category = String(formData.get("category") ?? "").trim().toUpperCase();
  const message = String(formData.get("message") ?? "").trim();

  if (!ALLOWED_PROTEST_CATEGORIES.has(category)) {
    return NextResponse.json(
      { ok: false, error: "Kategori protes tidak valid." },
      { status: 400 }
    );
  }

  if (message.length < 5) {
    return NextResponse.json(
      { ok: false, error: "Uraian protes minimal 5 karakter." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  let evidenceUrl: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_TICKET_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Ukuran bukti foto maksimal 5 MB." },
        { status: 400 }
      );
    }
    if (!isAllowedUploadMeta(file.name, file.type)) {
      return NextResponse.json(
        { ok: false, error: "Bukti foto harus berupa gambar (PNG, JPG, WEBP)." },
        { status: 400 }
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const saved = await saveTicketingImageFile(
      "protest",
      participant.eventId,
      bytes
    );
    if ("error" in saved) {
      return NextResponse.json(
        { ok: false, error: saved.error },
        { status: 400 }
      );
    }
    evidenceUrl = `/api/ticketing/image/${saved.filename}`;
  }

  try {
    const protest = await prisma.protestTicket.create({
      data: {
        eventId: participant.eventId,
        participantId: participant.id,
        category,
        message,
        evidenceUrl,
        status: "PENDING",
      },
      select: {
        id: true,
        category: true,
        message: true,
        evidenceUrl: true,
        status: true,
        officialResponse: true,
        resolvedAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ ok: true, protest });
  } catch (error) {
    console.error("POST /api/rekap/[token]/protest error:", error);
    return NextResponse.json(
      { ok: false, error: "Gagal mengirim protes. Coba lagi." },
      { status: 500 }
    );
  }
}
