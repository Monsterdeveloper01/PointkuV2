import {
  JudgeBracketPanel,
  type JudgeBracketMatchItem,
} from "@/components/judge-bracket-panel";
import { JudgeLoginForm } from "@/components/judge-login-form";
import { JudgeModeTabs } from "@/components/judge-portal-tabs";
import {
  JudgeScoringPanel,
  type JudgeParticipantView,
} from "@/components/judge-scoring-panel";
import { canJudgeAccessCategory } from "@/core/judge-auth";
import { verifyActiveJudgeSession } from "@/core/judge-auth/session";
import { prisma } from "@/lib/prisma";
import { parseEventRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function JudgePortalPage() {
  const verified = await verifyActiveJudgeSession();

  if (!verified) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-col px-4 py-12 sm:px-6">
        <JudgeLoginForm />
      </main>
    );
  }

  const [allCategories, eventModules, existingScores] = await Promise.all([
    prisma.category.findMany({
      where: { eventId: verified.event.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
    prisma.eventModule.findMany({
      where: {
        eventId: verified.event.id,
        module: { slug: { in: ["rubric", "bracket"] } },
      },
      include: { module: { select: { slug: true } } },
    }),
    prisma.score.findMany({
      where: {
        eventId: verified.event.id,
        moduleSlug: "rubric",
        judgeName: verified.judge.name,
      },
      orderBy: { createdAt: "desc" },
      select: {
        participantId: true,
        scoreData: true,
        totalScore: true,
      },
    }),
  ]);

  const rubricEventModule = eventModules.find(
    (m) => m.module.slug === "rubric"
  );
  const bracketEventModule = eventModules.find(
    (m) => m.module.slug === "bracket"
  );

  const allowedCategories = allCategories.filter((cat) =>
    canJudgeAccessCategory(verified.judge.categoryIds, cat.id)
  );
  const allowedCategoryIds = allowedCategories.map((c) => c.id);
  const categoryNameMap = new Map(allowedCategories.map((c) => [c.id, c.name]));

  const [participants, rawMatches] =
    allowedCategoryIds.length > 0
      ? await Promise.all([
          prisma.participant.findMany({
            where: {
              eventId: verified.event.id,
              categoryId: { in: allowedCategoryIds },
            },
            orderBy: [{ category: { name: "asc" } }, { code: "asc" }],
            select: {
              id: true,
              name: true,
              code: true,
              category: { select: { id: true, name: true } },
            },
          }),
          bracketEventModule
            ? prisma.match.findMany({
                where: {
                  eventId: verified.event.id,
                  categoryId: { in: allowedCategoryIds },
                },
                orderBy: [
                  { categoryId: "asc" },
                  { round: "asc" },
                  { matchOrder: "asc" },
                ],
              })
            : Promise.resolve([]),
        ])
      : [[], []];

  const latestByParticipant = new Map<
    string,
    { totalScore: number; scores: Record<string, number>; notes: string }
  >();

  for (const row of existingScores) {
    if (latestByParticipant.has(row.participantId)) continue;
    const rawData =
      row.scoreData && typeof row.scoreData === "object"
        ? (row.scoreData as Record<string, unknown>)
        : {};
    const rawScores =
      rawData.scores && typeof rawData.scores === "object"
        ? (rawData.scores as Record<string, unknown>)
        : {};
    const scores: Record<string, number> = {};
    for (const [key, value] of Object.entries(rawScores)) {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) {
        scores[key] = numeric;
      }
    }

    latestByParticipant.set(row.participantId, {
      totalScore: Number(row.totalScore),
      scores,
      notes: typeof rawData.notes === "string" ? rawData.notes : "",
    });
  }

  const participantViews: JudgeParticipantView[] = participants.map((p) => ({
    id: p.id,
    name: p.name,
    code: p.code,
    categoryId: p.category.id,
    categoryName: p.category.name,
    existingScore: latestByParticipant.get(p.id) ?? null,
  }));

  const eventRubricConfig = rubricEventModule
    ? parseEventRubricConfig(rubricEventModule.config)
    : null;

  const maxRoundByCategory = new Map<string, number>();
  for (const m of rawMatches) {
    const cur = maxRoundByCategory.get(m.categoryId) ?? 0;
    if (m.round > cur) maxRoundByCategory.set(m.categoryId, m.round);
  }

  const bracketMatches: JudgeBracketMatchItem[] = rawMatches.map((m) => ({
    id: m.id,
    round: m.round,
    matchOrder: m.matchOrder,
    participantAId: m.participantAId,
    participantBId: m.participantBId,
    scoreA: m.scoreA,
    scoreB: m.scoreB,
    winnerId: m.winnerId,
    nextMatchId: m.nextMatchId,
    nextSlot: m.nextSlot,
    status: m.status,
    updatedBy: m.updatedBy,
    updatedAt: m.updatedAt.toISOString(),
    categoryId: m.categoryId,
    categoryName: categoryNameMap.get(m.categoryId) ?? "",
    totalRounds: maxRoundByCategory.get(m.categoryId) ?? m.round,
  }));

  const rubricPanel = (
    <JudgeScoringPanel
      eventTitle={verified.event.title}
      judgeName={verified.judge.name}
      rubricEnabled={Boolean(rubricEventModule)}
      allowedCategories={allowedCategories}
      rubricByCategory={eventRubricConfig?.byCategory ?? {}}
      participants={participantViews}
    />
  );

  const bracketPanel = (
    <JudgeBracketPanel
      matches={bracketMatches}
      participants={participants.map((p) => ({
        id: p.id,
        name: p.name,
        code: p.code,
      }))}
    />
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      {bracketEventModule ? (
        <JudgeModeTabs
          rubricPanel={rubricPanel}
          bracketPanel={bracketPanel}
          bracketMatchCount={
            bracketMatches.filter(
              (m) =>
                m.status !== "FINISHED" && m.participantAId && m.participantBId
            ).length
          }
        />
      ) : (
        rubricPanel
      )}
    </main>
  );
}
