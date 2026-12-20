import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/core/admin/session";
import { getCurrentUser } from "@/core/auth/session";
import { readPaymentProofFile } from "@/core/payments/storage";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const [adminOk, user] = await Promise.all([
    isAdminAuthenticated(),
    getCurrentUser(),
  ]);

  if (!adminOk && !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const event = await prisma.event.findFirst({
    where: adminOk
      ? { id }
      : {
          id,
          OR: [{ userId: user!.id }, { userId: null }],
        },
    select: { paymentProofPath: true },
  });

  if (!event || !event.paymentProofPath) {
    return NextResponse.json(
      { error: "Bukti pembayaran tidak ditemukan." },
      { status: 404 }
    );
  }

  const file = await readPaymentProofFile(event.paymentProofPath);
  if (!file) {
    return NextResponse.json(
      { error: "File bukti pembayaran tidak ditemukan di server." },
      { status: 404 }
    );
  }

  const ext =
    file.mime === "image/png"
      ? "png"
      : file.mime === "image/webp"
        ? "webp"
        : "jpg";

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mime,
      "Content-Disposition": `inline; filename="proof.${ext}"`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
