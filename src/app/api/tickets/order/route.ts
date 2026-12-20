import { NextResponse } from "next/server";
import { isDemoEventId } from "@/core/auth/demo";
import { isAllowedUploadMeta } from "@/core/payments/config";
import {
  checkRateLimit,
  formatWaitTime,
  recordRateLimitHit,
} from "@/core/security/rate-limit";
import { getRequestClientIp } from "@/core/security/request-ip";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  TICKET_MODULE_SLUG,
  generateOrderToken,
  type TicketOrderItemSummary,
} from "@/modules/ticketing";
import {
  MAX_TICKET_UPLOAD_BYTES,
  saveTicketingImageFile,
} from "@/modules/ticketing/storage";

export const dynamic = "force-dynamic";

interface RawOrderItem {
  tierId?: unknown;
  qty?: unknown;
}

export async function POST(request: Request) {
  const ip = await getRequestClientIp();
  const limitKey = `ticket-order:${ip}`;
  const limitCheck = checkRateLimit(limitKey, 8);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Terlalu banyak permintaan pemesanan tiket. Silakan tunggu ${formatWaitTime(limitCheck.retryAfterSeconds)}.`,
      },
      { status: 429 }
    );
  }
  recordRateLimitHit(limitKey, 15 * 60 * 1000);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const eventId = String(formData.get("eventId") ?? "").trim();
  const buyerName = String(formData.get("buyerName") ?? "").trim();
  const buyerPhone = String(formData.get("buyerPhone") ?? "").trim();
  const buyerEmail = String(formData.get("buyerEmail") ?? "").trim() || null;
  const rawSupportedId = String(
    formData.get("supportedParticipantId") ?? ""
  ).trim();
  const rawItems = String(formData.get("items") ?? "").trim();

  if (!eventId) {
    return NextResponse.json(
      { ok: false, error: "Event tidak valid." },
      { status: 400 }
    );
  }

  if (isDemoEventId(eventId)) {
    return NextResponse.json(
      { ok: false, error: "Mode demo hanya lihat — pemesanan tiket dinonaktifkan." },
      { status: 403 }
    );
  }

  if (!buyerName || buyerName.length < 2) {
    return NextResponse.json(
      { ok: false, error: "Nama lengkap pembeli wajib diisi." },
      { status: 400 }
    );
  }

  if (!buyerPhone || buyerPhone.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Nomor WhatsApp pembeli wajib diisi dengan benar." },
      { status: 400 }
    );
  }

  let parsedItems: RawOrderItem[];
  try {
    const json = JSON.parse(rawItems);
    if (!Array.isArray(json) || json.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Pilih minimal 1 jenis tiket." },
        { status: 400 }
      );
    }
    parsedItems = json as RawOrderItem[];
  } catch {
    return NextResponse.json(
      { ok: false, error: "Daftar tiket tidak valid." },
      { status: 400 }
    );
  }

  // Aggregate quantities per tierId to handle duplicate entries safely
  const qtyByTierId = new Map<string, number>();
  for (const row of parsedItems) {
    const tierId = typeof row?.tierId === "string" ? row.tierId.trim() : "";
    const qty = Math.floor(Number(row?.qty));
    if (!tierId || !Number.isFinite(qty) || qty <= 0) {
      return NextResponse.json(
        { ok: false, error: "Jumlah tiket harus berupa angka positif." },
        { status: 400 }
      );
    }
    qtyByTierId.set(tierId, (qtyByTierId.get(tierId) ?? 0) + qty);
  }

  if (qtyByTierId.size === 0) {
    return NextResponse.json(
      { ok: false, error: "Pilih minimal 1 jenis tiket." },
      { status: 400 }
    );
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      isTicketingEnabled: true,
      enableSupporterSchoolVote: true,
      modules: {
        select: {
          module: { select: { slug: true } },
        },
      },
    },
  });

  if (!event) {
    return NextResponse.json(
      { ok: false, error: "Event tidak ditemukan." },
      { status: 404 }
    );
  }

  const hasTicketingModule = event.modules.some(
    (m) => m.module.slug === TICKET_MODULE_SLUG
  );
  if (!hasTicketingModule || !event.isTicketingEnabled) {
    return NextResponse.json(
      { ok: false, error: "Penjualan tiket event ini sedang ditutup." },
      { status: 403 }
    );
  }

  let supportedParticipantId: string | null = null;
  if (rawSupportedId && event.enableSupporterSchoolVote) {
    const participant = await prisma.participant.findFirst({
      where: { id: rawSupportedId, eventId: event.id },
      select: { id: true },
    });
    if (!participant) {
      return NextResponse.json(
        { ok: false, error: "Tim/sekolah dukungan tidak ditemukan pada event ini." },
        { status: 400 }
      );
    }
    supportedParticipantId = participant.id;
  }

  const tierIds = Array.from(qtyByTierId.keys());
  const tiers = await prisma.ticketTier.findMany({
    where: {
      id: { in: tierIds },
      eventId: event.id,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      price: true,
      quota: true,
      soldCount: true,
    },
  });

  const tierMap = new Map(tiers.map((t) => [t.id, t]));
  const itemsSummary: TicketOrderItemSummary[] = [];
  let totalAmount = 0;

  for (const [tierId, qty] of qtyByTierId.entries()) {
    const tier = tierMap.get(tierId);
    if (!tier) {
      return NextResponse.json(
        { ok: false, error: "Ada jenis tiket yang tidak tersedia atau nonaktif." },
        { status: 400 }
      );
    }
    if (tier.soldCount + qty > tier.quota) {
      const remaining = Math.max(0, tier.quota - tier.soldCount);
      return NextResponse.json(
        {
          ok: false,
          error: `Kuota tiket "${tier.name}" tidak mencukupi (tersisa ${remaining}).`,
        },
        { status: 400 }
      );
    }
    const subtotal = tier.price * qty;
    totalAmount += subtotal;
    itemsSummary.push({
      tierId: tier.id,
      tierName: tier.name,
      unitPrice: tier.price,
      qty,
      subtotal,
    });
  }

  const file = formData.get("file");
  let paymentProofUrl: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_TICKET_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Ukuran bukti pembayaran maksimal 5 MB." },
        { status: 400 }
      );
    }
    if (!isAllowedUploadMeta(file.name, file.type)) {
      return NextResponse.json(
        { ok: false, error: "Bukti pembayaran harus berupa gambar (PNG, JPG, WEBP)." },
        { status: 400 }
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const saved = await saveTicketingImageFile("proof", event.id, bytes);
    if ("error" in saved) {
      return NextResponse.json(
        { ok: false, error: saved.error },
        { status: 400 }
      );
    }
    paymentProofUrl = `/api/ticketing/image/${saved.filename}`;
  } else if (totalAmount > 0) {
    return NextResponse.json(
      { ok: false, error: "Bukti pembayaran wajib diunggah untuk tiket berbayar." },
      { status: 400 }
    );
  }

  const orderToken = generateOrderToken();

  try {
    await prisma.ticketOrder.create({
      data: {
        eventId: event.id,
        orderToken,
        buyerName,
        buyerPhone,
        buyerEmail,
        supportedParticipantId,
        totalAmount,
        itemsSummary: itemsSummary as unknown as Prisma.InputJsonValue,
        paymentProofUrl,
        status: "PENDING",
      },
    });
  } catch (error) {
    console.error("POST /api/tickets/order error:", error);
    return NextResponse.json(
      { ok: false, error: "Gagal membuat pesanan tiket. Coba lagi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    orderToken,
    redirectUrl: `/tiket/${orderToken}`,
  });
}
