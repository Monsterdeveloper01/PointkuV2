import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import { readCertificateBgFile } from "@/modules/certificates/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; filename: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, filename } = await context.params;
  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: { id: true },
  });

  if (!event) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const file = await readCertificateBgFile(filename);
  if (!file) {
    return NextResponse.json(
      { error: "Gambar template tidak ditemukan." },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mime,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
