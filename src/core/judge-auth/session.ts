import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { sanitizeJudgePin } from "@/core/judge-auth";
import { prisma } from "@/lib/prisma";

export const JUDGE_SESSION_COOKIE = "pointku_judge_session";

function getJudgeJwtSecret(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "pointku-dev-secret-change-in-production";
  return new TextEncoder().encode(`judge:${raw}`);
}

export interface JudgeSessionCookie {
  eventId: string;
  judgeId: string;
  judgeName: string;
  pin: string;
}

export async function signJudgeSessionToken(
  data: JudgeSessionCookie
): Promise<string> {
  return new SignJWT({
    eventId: data.eventId,
    judgeId: data.judgeId,
    judgeName: data.judgeName,
    pin: data.pin,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJudgeJwtSecret());
}

export async function createJudgeSession(
  data: JudgeSessionCookie
): Promise<void> {
  const token = await signJudgeSessionToken(data);

  const cookieStore = await cookies();
  cookieStore.set(JUDGE_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function destroyJudgeSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(JUDGE_SESSION_COOKIE);
}

export async function getJudgeSession(): Promise<JudgeSessionCookie | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(JUDGE_SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJudgeJwtSecret());
    if (
      typeof payload.eventId !== "string" ||
      typeof payload.judgeId !== "string" ||
      typeof payload.judgeName !== "string" ||
      typeof payload.pin !== "string"
    ) {
      return null;
    }

    const eventId = payload.eventId.trim();
    const judgeId = payload.judgeId.trim();
    const judgeName = payload.judgeName.trim();
    const pin = sanitizeJudgePin(payload.pin);
    if (!eventId || !judgeId || !judgeName || !pin) return null;

    return { eventId, judgeId, judgeName, pin };
  } catch {
    return null;
  }
}

export async function verifyActiveJudgeSession() {
  const session = await getJudgeSession();
  if (!session) return null;

  const event = await prisma.event.findFirst({
    where: {
      id: session.eventId,
      judgePin: session.pin,
      status: "ACTIVE",
    },
    select: {
      id: true,
      title: true,
      description: true,
      judgePin: true,
    },
  });

  if (!event) return null;

  const judge = await prisma.judge.findFirst({
    where: {
      id: session.judgeId,
      eventId: event.id,
    },
    select: {
      id: true,
      name: true,
      categoryIds: true,
      criteriaAssignments: true,
      canManagePenalty: true,
      canManageBracket: true,
      canManageTimer: true,
      canScanTickets: true,
    },
  });

  if (!judge) return null;

  return {
    session,
    event,
    judge,
  };
}
