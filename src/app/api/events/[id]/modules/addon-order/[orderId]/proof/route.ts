import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/core/admin/session";
import { getCurrentUser } from "@/core/auth/session";
import { readPaymentProofFile } from "@/core/payments/storage";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; orderId: string }> }
) {
  const { id, orderId } = await context.params;
  const isAdmin = await isAdminAuthenticated();
  const user = isAdmin ? null : await getCurrentUser();

  if (!isAdmin && !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const order = await prisma.moduleAddonOrder.findFirst({
    where: {
      id: orderId,
      eventId: id,
      ...(isAdmin
        ? {}
        : {
            event: {
              OR: [{ userId: user!.id }, { userId: null }],
            },
          }),
    },
    select: { proofPath: true },
  });

  if (!order?.proofPath) {
    return NextResponse.json({ error: "Bukti tidak ditemukan." }, { status: 404 });
  }

  const file = await readPaymentProofFile(order.proofPath);
  if (!file) {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mime,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
