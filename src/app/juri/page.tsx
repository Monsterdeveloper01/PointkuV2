import Image from "next/image";
import {
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  JudgeBracketPanel,
  type JudgeBracketMatchItem,
} from "@/components/judge-bracket-panel";
import { JudgeHeader } from "@/components/judge-header";
import { JudgeLoginForm } from "@/components/judge-login-form";
import {
  JudgeParticipantPicker,
  type JudgePickerParticipant,
} from "@/components/judge-participant-picker";
import { JudgePenaltyPanel } from "@/components/judge-penalty-panel";
import { JudgeRubricPenaltyTabs } from "@/components/judge-rubric-penalty-tabs";
import { JudgeTimerPanel } from "@/components/judge-timer-panel";
import { TicketGateScanner } from "@/components/ticket-gate-scanner";
import { normalizeTimerConfig } from "@/modules/rubric/timer";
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

export default async function JudgePortalPage() {
  const verified = await verifyActiveJudgeSession();

  // Page 1: Login Juri (dedicated full-screen layout without public navbar)
  if (!verified) {
    return (
      <main className="grid min-h-screen lg:grid-cols-12">
        {/* Left Brand Showcase Panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#1F356E] p-10 text-white lg:col-span-6 lg:flex xl:p-14">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.08]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
              backgroundSize: "24px 24px",
            }}
          />
          <div className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full bg-[#D6000D]/25 blur-3xl" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              <Image
                src="/brand/icon-favicon.png"
                alt="PointKu"
                width={28}
                height={28}
                className="size-7 object-contain"
              />
            </div>
            <span className="text-xl font-bold tracking-tight">PointKu</span>
          </div>

          <div className="relative z-10 max-w-md space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/15">
              <span className="size-2 rounded-full bg-[#D6000D]" />
              Portal Resmi Dewan Juri
            </div>

            <h2 className="text-3xl leading-tight font-extrabold tracking-tight xl:text-4xl">
              Nilai langsung dari HP, cepat, rapi, dan bebas salah hitung.
            </h2>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/10 backdrop-blur-xs">
                <div className="flex size-9 items-center justify-center rounded-lg bg-white text-[#2B468B]">
                  <ClipboardCheck className="size-5" />
                </div>
                <p className="mt-3 text-sm font-semibold">Penilaian Rubrik</p>
                <p className="mt-0.5 text-xs text-white/70">
                  Tombol predikat &amp; slider cepat
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/10 backdrop-blur-xs">
                <div className="flex size-9 items-center justify-center rounded-lg bg-[#D6000D] text-white">
                  <SlidersHorizontal className="size-5" />
                </div>
                <p className="mt-3 text-sm font-semibold">Fokus per Kriteria</p>
                <p className="mt-0.5 text-xs text-white/70">
                  Sesuai penugasan Master Juri
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/75">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-white" />
              Diverifikasi Master Juri
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-white" />
              Tanpa perlu daftar akun
            </span>
          </div>
        </section>

        {/* Right Judge Login Form Panel */}
        <section className="flex flex-col items-center justify-center bg-white px-6 py-12 sm:px-10 lg:col-span-6">
          <JudgeLoginForm />
        </section>
      </main>
    );
  }

  // Page 2: Pilih Peserta (dedicated JudgeHeader)
  const [allCategories, eventModules, existingScores] = await Promise.all([
    prisma.category.findMany({
      where: { eventId: verified.event.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
    prisma.eventModule.findMany({
      where: {
        eventId: verified.event.id,
        module: { slug: { in: ["rubric", "bracket", "ticketing-qr"] } },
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
  const ticketingEventModule = eventModules.find(
    (m) => m.module.slug === "ticketing-qr"
  );

  const allowedCategories = allCategories.filter((cat) =>
    canJudgeAccessCategory(verified.judge.categoryIds, cat.id)
  );
  const allowedCategoryIds = allowedCategories.map((c) => c.id);

  const participants =
    allowedCategoryIds.length > 0
      ? (
          await prisma.participant.findMany({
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
          })
        ).sort((a, b) => {
          const catCmp = a.category.name.localeCompare(b.category.name, "id");
          return catCmp !== 0 ? catCmp : compareParticipantCode(a.code, b.code);
        })
      : [];

  const latestScoreByParticipant = new Map<string, number>();
  for (const row of existingScores) {
    if (!latestScoreByParticipant.has(row.participantId)) {
      latestScoreByParticipant.set(row.participantId, Number(row.totalScore));
    }
  }

  const eventRubricConfig = rubricEventModule
    ? parseEventRubricConfig(rubricEventModule.config)
    : null;

  const categorySummaries = allowedCategories.map((cat) => {
    const cfg = eventRubricConfig?.byCategory[cat.id];
    const assignedCount = cfg
      ? cfg.sections.filter((sec) =>
          canJudgeAccessSection(
            verified.judge.criteriaAssignments,
            cat.id,
            sec.id
          )
        ).length
      : 0;
    return {
      id: cat.id,
      name: cat.name,
      hasRubric: assignedCount > 0,
    };
  });

  const hasAnyAssignedRubric = categorySummaries.some((c) => c.hasRubric);
  const canUsePenalty =
    Boolean(rubricEventModule) && Boolean(verified.judge.canManagePenalty);
  const canUseBracket =
    Boolean(bracketEventModule) && Boolean(verified.judge.canManageBracket);
  const canUseTimer =
    Boolean(rubricEventModule) && Boolean(verified.judge.canManageTimer);
  const canScanTickets =
    Boolean(ticketingEventModule) && Boolean(verified.judge.canScanTickets);

  const [penaltyRules, judgePenaltyLogs, rawMatches, timerConfigs, timerLogs] =
    allowedCategoryIds.length > 0
      ? await Promise.all([
          canUsePenalty
            ? prisma.penaltyRule.findMany({
                where: {
                  eventId: verified.event.id,
                  categoryId: { in: allowedCategoryIds },
                },
                orderBy: { createdAt: "asc" },
              })
            : Promise.resolve([]),
          canUsePenalty
            ? prisma.penaltyLog.findMany({
                where: {
                  eventId: verified.event.id,
                  categoryId: { in: allowedCategoryIds },
                  recordedBy: verified.judge.name,
                },
                orderBy: { createdAt: "desc" },
                take: 30,
                include: {
                  category: { select: { name: true } },
                  participant: { select: { code: true, name: true } },
                },
              })
            : Promise.resolve([]),
          canUseBracket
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
          canUseTimer
            ? prisma.timerConfig.findMany({
                where: {
                  eventId: verified.event.id,
                  categoryId: { in: allowedCategoryIds },
                },
              })
            : Promise.resolve([]),
          canUseTimer
            ? prisma.timerLog.findMany({
                where: {
                  eventId: verified.event.id,
                  categoryId: { in: allowedCategoryIds },
                },
                orderBy: { updatedAt: "desc" },
                take: 30,
                include: { participant: { select: { code: true } } },
              })
            : Promise.resolve([]),
        ])
      : [[], [], [], [], []];

  const categoryNameMap = new Map(allowedCategories.map((c) => [c.id, c.name]));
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

  const pickerParticipants: JudgePickerParticipant[] = participants.map((p) => ({
    id: p.id,
    code: p.code,
    categoryId: p.category.id,
    categoryName: p.category.name,
    score: latestScoreByParticipant.get(p.id) ?? null,
  }));

  const rubricPanel = (
    <JudgeParticipantPicker
      eventTitle={verified.event.title}
      judgeName={verified.judge.name}
      rubricEnabled={Boolean(rubricEventModule)}
      allowedCategories={categorySummaries}
      participants={pickerParticipants}
    />
  );

  const penaltyPanel = canUsePenalty ? (
    <JudgePenaltyPanel
      categories={allowedCategories}
      participants={participants.map((p) => ({
        id: p.id,
        categoryId: p.category.id,
        code: p.code,
      }))}
      rules={penaltyRules.map((r) => ({
        id: r.id,
        categoryId: r.categoryId,
        name: r.name,
        pointsPerUnit: r.pointsPerUnit,
        unitLabel: r.unitLabel,
      }))}
      recentLogs={judgePenaltyLogs.map((l) => ({
        id: l.id,
        categoryName: l.category.name,
        participantCode: l.participant.code,
        label: l.label,
        qty: l.qty,
        totalDeduction: l.totalDeduction,
        note: l.note,
      }))}
    />
  ) : null;

  const bracketPanel = canUseBracket ? (
    <JudgeBracketPanel
      matches={bracketMatches}
      participants={participants.map((p) => ({
        id: p.id,
        name: p.name,
        code: p.code,
      }))}
    />
  ) : null;

  const timerPanel = canUseTimer ? (
    <JudgeTimerPanel
      eventId={verified.event.id}
      categories={allowedCategories.map((cat) => {
        const cfgRow = timerConfigs.find((tc) => tc.categoryId === cat.id);
        const catParts = participants
          .filter((p) => p.category.id === cat.id)
          .map((p) => ({ id: p.id, code: p.code }));
        const catLogs = timerLogs
          .filter((l) => l.categoryId === cat.id)
          .slice(0, 15)
          .map((l) => ({
            id: l.id,
            participantCode: l.participant.code,
            totalActiveSeconds: l.totalActiveSeconds,
            overtimeSeconds: l.overtimeSeconds,
            calculatedPenalty: l.calculatedPenalty,
            recordedBy: l.recordedBy,
          }));
        return {
          id: cat.id,
          name: cat.name,
          config: normalizeTimerConfig(cat.id, cfgRow),
          participants: catParts,
          recentLogs: catLogs,
        };
      })}
    />
  ) : null;

  const gatePanel = canScanTickets ? (
    <TicketGateScanner mode="judge" />
  ) : null;

  const showSeparatePenaltyTab = canUsePenalty && !hasAnyAssignedRubric;
  const showTabs =
    showSeparatePenaltyTab || canUseBracket || canUseTimer || canScanTickets;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <JudgeHeader
        eventTitle={verified.event.title}
        judgeName={verified.judge.name}
        isDemoMode={isDemoEventId(verified.event.id)}
      />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {showTabs ? (
          <JudgeRubricPenaltyTabs
            rubricPanel={hasAnyAssignedRubric ? rubricPanel : undefined}
            timerPanel={timerPanel ?? undefined}
            penaltyPanel={showSeparatePenaltyTab ? (penaltyPanel ?? undefined) : undefined}
            bracketPanel={bracketPanel ?? undefined}
            gatePanel={gatePanel ?? undefined}
          />
        ) : (
          rubricPanel
        )}
      </main>
    </div>
  );
}
