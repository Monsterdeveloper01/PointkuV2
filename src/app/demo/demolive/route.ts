import { NextResponse } from "next/server";
import { DEMO_EVENT_ID, DEMO_USER_EMAIL } from "@/core/auth/demo";
import { createAuthSession } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const demoUser = await prisma.user.findUnique({
    where: { email: DEMO_USER_EMAIL },
    select: { id: true },
  });

  const demoEvent = demoUser
    ? await prisma.event.findUnique({
        where: { id: DEMO_EVENT_ID },
        select: { id: true },
      })
    : null;

  if (!demoUser || !demoEvent) {
    return NextResponse.redirect(
      new URL("/demo?status=not-seeded", request.url)
    );
  }

  // Sign in strictly as the read-only demo account (all mutations blocked server-side)
  await createAuthSession(demoUser.id);
  return NextResponse.redirect(new URL(`/events/${DEMO_EVENT_ID}`, request.url));
}
