import { NextResponse } from "next/server";
import { DEMO_EVENT_ID } from "@/core/auth/demo";
import { createJudgeSession } from "@/core/judge-auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const demoEvent = await prisma.event.findUnique({
    where: { id: DEMO_EVENT_ID },
    select: {
      id: true,
      judgePin: true,
      judges: {
        orderBy: [{ canManageTimer: "desc" }, { createdAt: "asc" }],
        take: 1,
        select: { id: true, name: true },
      },
    },
  });

  const demoJudge = demoEvent?.judges[0];
  if (!demoEvent || !demoJudge) {
    return NextResponse.redirect(
      new URL("/demo?status=not-seeded", request.url)
    );
  }

  // Sign in strictly as the read-only demo judge (all mutations blocked server-side)
  await createJudgeSession({
    eventId: demoEvent.id,
    judgeId: demoJudge.id,
    judgeName: demoJudge.name,
    pin: demoEvent.judgePin,
  });

  return NextResponse.redirect(new URL("/juri", request.url));
}
