import { NextResponse } from "next/server";
import { isDemoEventId, isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { isAllowedUploadMeta } from "@/core/payments/config";
import {
  PAYMENT_LOCKED_ERROR,
  isEventPaymentUnlocked,
} from "@/core/payments/guard";
import { prisma } from "@/lib/prisma";
import { TICKET_MODULE_SLUG } from "@/modules/ticketing";
import {
  MAX_TICKET_UPLOAD_BYTES,
  saveTicketingImageFile,
} from "@/modules/ticketing/storage";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawEventId } = await context.params;
  const eventId = rawEventId.trim();

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Silakan login terlebih dahulu." },
      { status: 401 }
    );
  }

  if (isDemoUserEmail(user.email) || isDemoEventId(eventId)) {
    return NextResponse.json(
      { ok: false, error: "Mode demo hanya lihat — upload dinonaktifkan." },
      { status: 403 }
    );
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
    return NextResponse.json(
      { ok: false, error: "Event tidak ditemukan atau akses ditolak." },
      { status: 404 }
    );
  }

  if (!isEventPaymentUnlocked(event)) {
    return NextResponse.json(
      { ok: false, error: PAYMENT_LOCKED_ERROR },
      { status: 403 }
    );
  }

  const hasTicketingModule = event.modules.some(
    (m) => m.module.slug === TICKET_MODULE_SLUG
  );
  if (!hasTicketingModule) {
    return NextResponse.json(
      {
        ok: false,
        error: "Modul Tiket Suporter, QR Gate & Kotak Protes belum aktif pada event ini.",
      },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format upload tidak valid." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { ok: false, error: "Pilih file gambar terlebih dahulu." },
      { status: 400 }
    );
  }

  if (file.size > MAX_TICKET_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Ukuran gambar maksimal 5 MB." },
      { status: 400 }
    );
  }

  if (!isAllowedUploadMeta(file.name, file.type)) {
    return NextResponse.json(
      { ok: false, error: "Format file harus PNG, JPG/JPEG, atau WEBP." },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const saved = await saveTicketingImageFile("qris", event.id, bytes);
  if ("error" in saved) {
    return NextResponse.json(
      { ok: false, error: saved.error },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    url: `/api/ticketing/image/${saved.filename}`,
  });
}
