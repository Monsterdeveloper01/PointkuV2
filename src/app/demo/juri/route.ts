  import { NextResponse } from "next/server";
import { DEMO_EVENT_ID, getPublicOrigin } from "@/core/auth/demo";
import {
  JUDGE_SESSION_COOKIE,
  signJudgeSessionToken,
} from "@/core/judge-auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);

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
    return NextResponse.redirect(`${origin}/demo?status=not-seeded`);
  }

  const token = await signJudgeSessionToken({
    eventId: demoEvent.id,
    judgeId: demoJudge.id,
    judgeName: demoJudge.name,
    pin: demoEvent.judgePin,
  });

  const targetUrl = `${origin}/juri`;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"/><meta http-equiv="refresh" content="0;url=${targetUrl}"/><title>Membuka Demo Juri...</title></head><body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#F8FAFC;color:#2B468B"><p>Membuka Demo Portal Juri...</p><script>window.location.replace(${JSON.stringify(targetUrl)});</script></body></html>`;

  const response = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });

  response.cookies.set(JUDGE_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
