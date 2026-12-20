import { NextResponse } from "next/server";
import { getPublicOrigin } from "@/core/auth/demo";
import { destroyAuthSession } from "@/core/auth/session";
import { destroyJudgeSession } from "@/core/judge-auth/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);
  const { searchParams } = new URL(request.url);
  const rawTo = searchParams.get("to") ?? "/register";
  const safeTo =
    rawTo.startsWith("/") && !rawTo.startsWith("//") ? rawTo : "/register";

  await Promise.all([destroyAuthSession(), destroyJudgeSession()]);

  return NextResponse.redirect(`${origin}${safeTo}`);
}
