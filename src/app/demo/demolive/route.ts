import { NextResponse } from "next/server";
import {
  DEMO_EVENT_ID,
  DEMO_USER_EMAIL,
  getPublicOrigin,
} from "@/core/auth/demo";
import { AUTH_COOKIE_NAME, signAuthSessionToken } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ALLOWED_STEP_PATHS: Record<string, string> = {
  overview: "",
  categories: "/categories",
  participants: "/participants",
  judges: "/judges",
  rubric: "/rubric",
  timer: "/timer?tab=live",
  bracket: "/bracket",
  "live-recap": "/live-recap",
  awards: "/awards",
  "leaderboard-settings": "/leaderboard-settings",
  certificates: "/certificates",
  reports: "/reports?tab=recap",
  ticketing: "/ticketing",
  protests: "/protests",
};

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);
  const url = new URL(request.url);
  const requestedStep = (url.searchParams.get("step") ?? "overview").trim();
  const suffix = Object.hasOwn(ALLOWED_STEP_PATHS, requestedStep)
    ? ALLOWED_STEP_PATHS[requestedStep]
    : "";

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

  const token = await signAuthSessionToken(demoUser.id);
  const targetUrl = `${origin}/events/${DEMO_EVENT_ID}${suffix}`;

  // Return 200 HTML handoff so strict in-app WebViews (Instagram/TikTok/WA)
  // always persist the Set-Cookie header before navigating to the demo event.
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"/><meta http-equiv="refresh" content="0;url=${targetUrl}"/><title>Membuka Live Demo...</title></head><body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#F8FAFC;color:#2B468B"><p>Membuka Live Demo PointKu...</p><script>window.location.replace(${JSON.stringify(targetUrl)});</script></body></html>`;

  const response = new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });

  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
