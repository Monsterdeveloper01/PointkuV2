import { NextResponse } from "next/server";
import { readTicketingImageFile } from "@/modules/ticketing/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  const result = await readTicketingImageFile(filename);
  if (!result) {
    return NextResponse.json({ error: "Gambar tidak ditemukan." }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": result.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
