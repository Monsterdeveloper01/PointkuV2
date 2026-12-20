import { notFound, redirect } from "next/navigation";
import { JudgeHeader } from "@/components/judge-header";
import { JudgeScoreForm } from "@/components/judge-score-form";
import {
  canJudgeAccessCategory,
  canJudgeAccessSection,
} from "@/core/judge-auth";
import { verifyActiveJudgeSession } from "@/core/judge-auth/session";
import { isDemoEventId } from "@/core/auth/demo";
import { compareParticipantCode } from "@/core/participants";
import { prisma } from "@/lib/prisma";
import { parseEventRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function JudgeScoreParticipantPage({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  const verified = await verifyActiveJudgeSession();
  if (!verified) {
    redirect("/juri");
  }

  const { participantId } = await params;

  const [participant, rubricEventModule, existingRow, scoredRows] =
    await Promise.all([
      prisma.participant.findFirst({
        where: { id: participantId, eventId: verified.event.id },
        select: {
          id: true,
          name: true,
          code: true,
          categoryId: true,
          category: { select: { id: true, name: true, format: true } },
        },
      }),
      prisma.eventModule.findFirst({
        where: {
          eventId: verified.event.id,
          module: { slug: "rubric" },
        },
        select: { config: true },
      }),
      prisma.score.findFirst({
        where: {
          eventId: verified.event.id,
          participantId,
          moduleSlug: "rubric",
          judgeName: verified.judge.name,
        },
        orderBy: { createdAt: "desc" },
        select: {
          scoreData: true,
          totalScore: true,
        },
      }),
      prisma.score.findMany({
        where: {
          eventId: verified.event.id,
          moduleSlug: "rubric",
          judgeName: verified.judge.name,
        },
        distinct: ["participantId"],
        select: { participantId: true },
      }),
    ]);

  if (!participant) {
    notFound();
  }

  if (
    participant.category.format === "BRACKET" ||
    !canJudgeAccessCategory(verified.judge.categoryIds, participant.categoryId)
  ) {
    redirect("/juri");
  }

  const sameCategoryList = (
    await prisma.participant.findMany({
      where: {
        eventId: verified.event.id,
        categoryId: participant.categoryId,
      },
      orderBy: [{ code: "asc" }],
      select: { id: true, code: true },
    })
  ).sort((a, b) => compareParticipantCode(a.code, b.code));

  const scoredSet = new Set(scoredRows.map((s) => s.participantId));

  const rawData =
    existingRow?.scoreData && typeof existingRow.scoreData === "object"
      ? (existingRow.scoreData as Record<string, unknown>)
      : {};
  const rawScores =
    rawData.scores && typeof rawData.scores === "object"
      ? (rawData.scores as Record<string, unknown>)
      : {};
  const existingScores: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawScores)) {
    const num = Number(v);
    if (Number.isFinite(num)) existingScores[k] = num;
  }

  // Find next participant in the same category (prefer unscored)
  const currentIdx = sameCategoryList.findIndex((p) => p.id === participant.id);
  const candidatesAfter =
    currentIdx >= 0
      ? [
          ...sameCategoryList.slice(currentIdx + 1),
          ...sameCategoryList.slice(0, currentIdx),
        ]
      : sameCategoryList.filter((p) => p.id !== participant.id);
  const nextParticipant =
    candidatesAfter.find((p) => !scoredSet.has(p.id)) ??
    candidatesAfter[0] ??
    null;

  // Filter rubric strictly to sections assigned to this judge
  const eventRubricConfig = rubricEventModule
    ? parseEventRubricConfig(rubricEventModule.config)
    : null;
  const rawCategoryRubric = eventRubricConfig?.byCategory[participant.categoryId];
  const filteredRubric = rawCategoryRubric
    ? {
        ...rawCategoryRubric,
        sections: rawCategoryRubric.sections.filter((sec) =>
          canJudgeAccessSection(
            verified.judge.criteriaAssignments,
            participant.categoryId,
            sec.id
          )
        ),
      }
    : null;

  const canUsePenalty =
    Boolean(rubricEventModule) && Boolean(verified.judge.canManagePenalty);

  const [penaltyRules, existingPenaltyLogs] = canUsePenalty
    ? await Promise.all([
        prisma.penaltyRule.findMany({
          where: {
            eventId: verified.event.id,
            categoryId: participant.categoryId,
          },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            pointsPerUnit: true,
            unitLabel: true,
          },
        }),
        prisma.penaltyLog.findMany({
          where: {
            eventId: verified.event.id,
            categoryId: participant.categoryId,
            participantId: participant.id,
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            label: true,
            qty: true,
            totalDeduction: true,
            note: true,
            recordedBy: true,
          },
        }),
      ])
    : [[], []];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <JudgeHeader
        eventTitle={verified.event.title}
        judgeName={verified.judge.name}
        isDemoMode={isDemoEventId(verified.event.id)}
      />
      <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <JudgeScoreForm
          participant={{
            id: participant.id,
            code: participant.code,
            categoryId: participant.categoryId,
            categoryName: participant.category.name,
            existingScores,
            existingNotes:
              typeof rawData.notes === "string" ? rawData.notes : "",
            existingTotal: existingRow ? Number(existingRow.totalScore) : null,
          }}
          rubric={filteredRubric}
          nextParticipant={
            nextParticipant
              ? {
                  id: nextParticipant.id,
                  code: nextParticipant.code,
                }
              : null
          }
          penaltyConfig={
            canUsePenalty
              ? {
                  judgeName: verified.judge.name,
                  rules: penaltyRules,
                  logs: existingPenaltyLogs,
                }
              : null
          }
        />
      </main>
    </div>
  );
}
