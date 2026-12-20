import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { isDemoEventId, isDemoUserEmail } from "@/core/auth/demo";
import { verifyActiveJudgeSession } from "@/core/judge-auth/session";
import {
  checkRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import { prisma } from "@/lib/prisma";
import { normalizeTicketCode } from "@/modules/ticketing";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const ip = await getRequestClientIp();
  const scanLimitKey = `ticket-scan:${ip}`;
  const scanLimit = checkRateLimit(scanLimitKey, 120);
  if (!scanLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        status: "RATE_LIMITED",
        message: `Terlalu banyak permintaan scan. Tunggu ${formatWaitTime(scanLimit.retryAfterSeconds)}.`,
      },
      { status: 429 }
    );
  }
  recordRateLimitHit(scanLimitKey, 60 * 1000);

  let body: { code?: string; eventId?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, status: "INVALID", message: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const rawCode = (body.code ?? "").trim();
  if (!rawCode) {
    return NextResponse.json(
      { ok: false, status: "INVALID", message: "Kode tiket kosong." },
      { status: 400 }
    );
  }

  // Authorize either Event Owner or Judge with canScanTickets
  const user = await getCurrentUser();
  const judgeVerified = user ? null : await verifyActiveJudgeSession();

  if (!user && !judgeVerified) {
    return NextResponse.json(
      { ok: false, status: "UNAUTHORIZED", message: "Silakan login terlebih dahulu." },
      { status: 401 }
    );
  }

  if (
    (user && isDemoUserEmail(user.email)) ||
    (judgeVerified && isDemoEventId(judgeVerified.event.id))
  ) {
    return NextResponse.json(
      { ok: false, status: "DEMO", message: "Mode demo hanya lihat — scan tiket dinonaktifkan." },
      { status: 403 }
    );
  }

  let authorizedEventId: string | null = null;
  let scannedByUserId: string | null = null;
  let scannedByJudgeId: string | null = null;

  if (user) {
    const requestedEventId = body.eventId?.trim();
    if (!requestedEventId) {
      return NextResponse.json(
        { ok: false, status: "INVALID", message: "eventId wajib diisi untuk panitia." },
        { status: 400 }
      );
    }
    const event = await prisma.event.findFirst({
      where: {
        id: requestedEventId,
        OR: [{ userId: user.id }, { userId: null }],
      },
      select: { id: true },
    });
    if (!event) {
      return NextResponse.json(
        { ok: false, status: "UNAUTHORIZED", message: "Akses ke event ditolak." },
        { status: 403 }
      );
    }
    authorizedEventId = event.id;
    scannedByUserId = user.id;
  } else if (judgeVerified) {
    if (!judgeVerified.judge.canScanTickets) {
      return NextResponse.json(
        {
          ok: false,
          status: "UNAUTHORIZED",
          message: "Akun Anda belum memiliki izin Scan Tiket Gate.",
        },
        { status: 403 }
      );
    }
    authorizedEventId = judgeVerified.event.id;
    scannedByJudgeId = judgeVerified.judge.id;
  }

  if (!authorizedEventId) {
    return NextResponse.json(
      { ok: false, status: "UNAUTHORIZED", message: "Akses ditolak." },
      { status: 403 }
    );
  }

  // Lookup by exact ticketToken OR normalized short ticketCode
  const upperCode = normalizeTicketCode(rawCode);
  const ticket = await prisma.ticketItem.findFirst({
    where: {
      eventId: authorizedEventId,
      OR: [{ ticketToken: rawCode }, { ticketCode: upperCode }],
    },
    include: {
      tier: { select: { name: true } },
      order: {
        select: {
          buyerName: true,
          buyerPhone: true,
          supportedParticipant: { select: { name: true, code: true } },
        },
      },
    },
  });

  if (!ticket) {
    return NextResponse.json({
      ok: false,
      status: "NOT_FOUND",
      message: "TIKET TIDAK VALID — Tidak ditemukan pada event ini.",
    });
  }

  if (ticket.status === "VOID") {
    return NextResponse.json({
      ok: false,
      status: "VOID",
      message: "TIKET TIDAK VALID — Tiket telah dibatalkan oleh panitia.",
      ticket: {
        ticketCode: ticket.ticketCode,
        buyerName: ticket.order.buyerName,
        tierName: ticket.tier.name,
      },
    });
  }

  // Atomic check-and-update to prevent double check-in race conditions
  const now = new Date();
  const updated = await prisma.ticketItem.updateMany({
    where: {
      id: ticket.id,
      status: "ACTIVE",
    },
    data: {
      status: "USED",
      usedAt: now,
      scannedByUserId,
      scannedByJudgeId,
    },
  });

  if (updated.count === 0) {
    const fresh = await prisma.ticketItem.findUnique({
      where: { id: ticket.id },
      select: { usedAt: true },
    });
    const usedAtIso = fresh?.usedAt?.toISOString() ?? ticket.usedAt?.toISOString() ?? null;
    const formattedTime = fresh?.usedAt
      ? new Intl.DateTimeFormat("id-ID", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(fresh.usedAt)
      : "sebelumnya";

    return NextResponse.json({
      ok: false,
      status: "ALREADY_USED",
      message: `SUDAH DIGUNAKAN pada ${formattedTime}`,
      usedAt: usedAtIso,
      ticket: {
        ticketCode: ticket.ticketCode,
        buyerName: ticket.order.buyerName,
        tierName: ticket.tier.name,
        supportedSchool: ticket.order.supportedParticipant
          ? `${ticket.order.supportedParticipant.code} — ${ticket.order.supportedParticipant.name}`
          : null,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    status: "VALID",
    message: `TIKET VALID — ${ticket.order.buyerName} / ${ticket.tier.name}`,
    usedAt: now.toISOString(),
    ticket: {
      ticketCode: ticket.ticketCode,
      buyerName: ticket.order.buyerName,
      tierName: ticket.tier.name,
      supportedSchool: ticket.order.supportedParticipant
        ? `${ticket.order.supportedParticipant.code} — ${ticket.order.supportedParticipant.name}`
        : null,
    },
  });
}
