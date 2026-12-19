import { cookies } from "next/headers";
import { sanitizeJudgePin } from "@/core/judge-auth";
import { prisma } from "@/lib/prisma";

export const JUDGE_SESSION_COOKIE = "pointku_judge_session";

export interface JudgeSessionCookie {
  eventId: string;
  judgeId: string;
  judgeName: string;
  pin: string;
}

export async function getJudgeSession(): Promise<JudgeSessionCookie | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(JUDGE_SESSION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<JudgeSessionCookie>;
    if (
      typeof parsed.eventId !== "string" ||
      typeof parsed.judgeId !== "string" ||
      typeof parsed.judgeName !== "string" ||
      typeof parsed.pin !== "string"
    ) {
      return null;
    }

    const eventId = parsed.eventId.trim();
    const judgeId = parsed.judgeId.trim();
    const judgeName = parsed.judgeName.trim();
    const pin = sanitizeJudgePin(parsed.pin);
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
    },
  });

  if (!judge) return null;

  return {
    session,
    event,
    judge,
  };
}
