import { NextResponse } from "next/server";
import { getCurrentUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import {
  buildBracketRecapCsv,
  buildRubricRecapCsv,
} from "@/modules/reports/csv";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

function safeFilenamePart(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "rekap";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const categoryId = searchParams.get("categoryId")?.trim() ?? "";
  const requestedType = searchParams.get("type")?.trim() ?? "auto";

  if (!categoryId) {
    return NextResponse.json(
      { error: "categoryId wajib disertakan." },
      { status: 400 }
    );
  }

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
    },
  });

  if (!event) {
    return NextResponse.json(
      { error: "Event tidak ditemukan atau akses ditolak." },
      { status: 404 }
    );
  }

  const category = await prisma.category.findFirst({
    where: { id: categoryId, eventId: event.id },
    select: { id: true, name: true },
  });

  if (!category) {
    return NextResponse.json(
      { error: "Jenjang tidak ditemukan pada event ini." },
      { status: 404 }
    );
  }

  const [participants, matches, scores, penaltyLogs, awardRules] = await Promise.all([
    prisma.participant.findMany({
      where: { eventId: event.id, categoryId: category.id },
      orderBy: [{ code: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true, code: true },
    }),
    prisma.match.findMany({
      where: { eventId: event.id, categoryId: category.id, stage: "KNOCKOUT" },
      orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
      select: {
        round: true,
        matchOrder: true,
        participantAId: true,
        participantBId: true,
        scoreA: true,
        scoreB: true,
        winnerId: true,
        status: true,
      },
    }),
    prisma.score.findMany({
      where: {
        eventId: event.id,
        moduleSlug: "rubric",
        participant: { categoryId: category.id },
      },
      orderBy: { createdAt: "desc" },
      select: {
        participantId: true,
        judgeName: true,
        scoreData: true,
        totalScore: true,
        createdAt: true,
      },
    }),
    prisma.penaltyLog.findMany({
      where: { eventId: event.id, categoryId: category.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        participantId: true,
        label: true,
        pointsPerUnit: true,
        qty: true,
        totalDeduction: true,
        note: true,
        recordedBy: true,
        createdAt: true,
      },
    }),
    prisma.awardRule.findMany({
      where: { eventId: event.id, categoryId: category.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const useBracket =
    requestedType === "bracket" ||
    (requestedType === "auto" && matches.length > 0);

  let csvContent: string;
  let filenameSuffix: string;

  if (useBracket) {
    csvContent = buildBracketRecapCsv({ matches, participants });
    filenameSuffix = "bracket";
  } else {
    const rubricConfig = getCategoryRubricConfig(
      event.modules[0]?.config,
      category.id
    );
    const leaderboardRows = aggregateLeaderboardByCriteria(
      participants,
      scores,
      rubricConfig
    );
    const computedAwards =
      awardRules.length > 0
        ? computeAwardsForCategory({
            rules: awardRules,
            participants,
            scores,
            penaltyLogs,
            rubricConfig,
          })
        : [];
    csvContent = buildRubricRecapCsv({
      leaderboardRows,
      rubricConfig,
      rawScores: scores,
      penaltyLogs,
      computedAwards,
    });
    filenameSuffix = "rubrik";
  }

  const filename = `rekap-${safeFilenamePart(event.title)}-${safeFilenamePart(category.name)}-${filenameSuffix}.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
