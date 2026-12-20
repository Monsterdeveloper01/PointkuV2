import { NextResponse } from "next/server";
import {
  DEMO_EVENT_ID,
  DEMO_USER_EMAIL,
  getPublicOrigin,
} from "@/core/auth/demo";
import { createAuthSession } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);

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
    return NextResponse.redirect(`${origin}/demo?status=not-seeded`);
  }

  await createAuthSession(demoUser.id);
  return NextResponse.redirect(`${origin}/events/${DEMO_EVENT_ID}`);
}
