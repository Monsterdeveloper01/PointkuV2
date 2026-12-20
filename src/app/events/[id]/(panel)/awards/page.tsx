import Link from "next/link";
import { notFound } from "next/navigation";
import { AwardManager } from "@/components/award-manager";
import { FavoriteAwardsManager } from "@/components/favorite-awards-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Trophy } from "lucide-react";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import {
  computeGroupStandings,
  normalizeTournamentFormat,
} from "@/modules/bracket/group-stage";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import {
  computeAwardsForCategory,
  normalizeAwardSourceType,
  parseCriteriaIds,
} from "@/modules/leaderboard/awards";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";
import { TICKET_MODULE_SLUG } from "@/modules/ticketing";

export const dynamic = "force-dynamic";

export default async function EventAwardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const user = await requireUser(`/events/${id}/awards`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: { in: ["rubric", TICKET_MODULE_SLUG] } } },
        select: { config: true, module: { select: { slug: true } } },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { awardRules: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const rubricEventModule = event.modules.find(
    (m) => m.module.slug === "rubric"
  );
  const showSupporterLeaderboard =
    event.enableSupporterSchoolVote &&
    event.modules.some((m) => m.module.slug === TICKET_MODULE_SLUG);

  const [allParticipants, favoriteCategories, supporterOrders] = await Promise.all([
    prisma.participant.findMany({
      where: { eventId: event.id },
      orderBy: [{ code: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    }),
    prisma.favoriteCategory.findMany({
      where: { eventId: event.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        entries: {
          select: { participantId: true, count: true, postUrl: true },
        },
      },
    }),
    showSupporterLeaderboard
      ? prisma.ticketOrder.findMany({
          where: {
            eventId: event.id,
            status: "APPROVED",
            supportedParticipantId: { not: null },
          },
          select: {
            supportedParticipant: {
              select: {
                id: true,
                code: true,
                name: true,
                category: { select: { name: true } },
              },
            },
            items: {
              where: { status: { in: ["ACTIVE", "USED"] } },
              select: { id: true },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const supporterMap = new Map<
    string,
    {
      participantId: string;
      code: string;
      name: string;
      categoryName: string;
      ticketCount: number;
    }
  >();
  for (const order of supporterOrders) {
    const p = order.supportedParticipant;
    if (!p || order.items.length === 0) continue;
    const existing = supporterMap.get(p.id);
    if (existing) {
      existing.ticketCount += order.items.length;
    } else {
      supporterMap.set(p.id, {
        participantId: p.id,
        code: p.code,
        name: p.name,
        categoryName: p.category.name,
        ticketCount: order.items.length,
      });
    }
  }
  const supporterLeaderboard = [...supporterMap.values()].sort(
    (a, b) => b.ticketCount - a.ticketCount || a.code.localeCompare(b.code)
  );

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  const tournamentFormat = normalizeTournamentFormat(
    activeCategory?.tournamentFormat
  );
  const isRoundRobin =
    activeCategory?.format === "BRACKET" && tournamentFormat === "ROUND_ROBIN";

  const [
    awardRules,
    participants,
    scores,
    penaltyLogs,
    matches,
    tournamentGroups,
  ] = activeCategory
    ? await Promise.all([
        prisma.awardRule.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.participant.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ code: "asc" }, { createdAt: "asc" }],
          select: { id: true, name: true, code: true },
        }),
        prisma.score.findMany({
          where: {
            eventId: event.id,
            moduleSlug: "rubric",
            participant: { categoryId: activeCategory.id },
          },
          select: {
            participantId: true,
            judgeName: true,
            scoreData: true,
            totalScore: true,
            createdAt: true,
          },
        }),
        prisma.penaltyLog.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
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
        prisma.match.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
          select: {
            id: true,
            stage: true,
            groupId: true,
            round: true,
            participantAId: true,
            participantBId: true,
            scoreA: true,
            scoreB: true,
            isDraw: true,
            winnerId: true,
            status: true,
          },
        }),
        isRoundRobin
          ? prisma.tournamentGroup.findMany({
              where: { eventId: event.id, categoryId: activeCategory.id },
              orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
              include: {
                teams: {
                  include: {
                    participant: {
                      select: { id: true, code: true, name: true },
                    },
                  },
                },
              },
            })
          : Promise.resolve([]),
      ])
    : [[], [], [], [], [], []];

  const knockoutMatches = matches.filter((m) => m.stage !== "GROUP");
  const bracketPlacements = deriveBracketPlacements(
    knockoutMatches,
    participants
  );

  const groupMatches = matches.filter((m) => m.stage === "GROUP");
  const roundRobinStandings =
    isRoundRobin && activeCategory
      ? tournamentGroups.map((group) => {
          const teams = group.teams.map((t) => t.participant);
          const grpMatches = groupMatches.filter((m) => m.groupId === group.id);
          const standings = computeGroupStandings({
            teams,
            matches: grpMatches.map((m) => ({
              id: m.id,
              groupId: m.groupId,
              participantAId: m.participantAId,
              participantBId: m.participantBId,
              scoreA: m.scoreA,
              scoreB: m.scoreB,
              isDraw: m.isDraw,
              status: m.status,
              winnerId: m.winnerId,
            })),
            pointsWin: activeCategory.pointsWin ?? 3,
            pointsDraw: activeCategory.pointsDraw ?? 1,
            pointsLoss: activeCategory.pointsLoss ?? 0,
          });
          return {
            group,
            top3: standings.slice(0, 3),
            finishedCount: grpMatches.filter((m) => m.status === "FINISHED")
              .length,
            totalMatches: grpMatches.length,
          };
        })
      : [];

  const rubricConfig = activeCategory
    ? getCategoryRubricConfig(rubricEventModule?.config, activeCategory.id)
    : null;

  const computedAwards = activeCategory
    ? computeAwardsForCategory({
        rules: awardRules,
        participants,
        scores,
        penaltyLogs,
        rubricConfig,
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Pengaturan Juara &amp; Peringkat
        </h1>
        <p className="text-sm text-muted-foreground">
          Rakit kategori juara bebas per jenjang (Juara Umum, Utama, Harapan,
          atau Kriteria Khusus seperti Kostum/Variasi Formasi) — bawaan Core
          tanpa biaya tambahan.
        </p>
      </div>

      {!activeCategory ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center text-sm text-muted-foreground">
            <p>Belum ada Jenjang / Divisi pada event ini.</p>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Tambah Jenjang Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : activeCategory.format === "BRACKET" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {event.categories.map((c) => (
                <Button
                  key={c.id}
                  asChild
                  size="sm"
                  variant={c.id === activeCategory.id ? "default" : "outline"}
                >
                  <Link href={`/events/${event.id}/awards?categoryId=${c.id}`}>
                    {c.name}
                  </Link>
                </Button>
              ))}
            </CardContent>
          </Card>

          {isRoundRobin ? (
            <Card className="border-amber-200 bg-amber-50/40">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="size-4 text-amber-600" />
                  Juara Otomatis Liga / Round-Robin — {activeCategory.name}
                </CardTitle>
                <CardDescription>
                  Jenjang ini memakai format{" "}
                  <strong>Liga / Round-Robin</strong> (Menang{" "}
                  {activeCategory.pointsWin} · Seri {activeCategory.pointsDraw}{" "}
                  · Kalah {activeCategory.pointsLoss}) — peringkat ditetapkan
                  otomatis dari klasemen akhir di menu{" "}
                  <Link
                    href={`/events/${event.id}/bracket?categoryId=${activeCategory.id}`}
                    className="font-semibold text-[#2B468B] underline"
                  >
                    Bagan &amp; Bracket
                  </Link>
                  .
                </CardDescription>
              </CardHeader>
              <CardContent>
                {roundRobinStandings.length === 0 ? (
                  <p className="rounded-lg border border-dashed bg-white px-4 py-6 text-center text-sm text-muted-foreground">
                    Belum ada grup atau jadwal liga yang dibuat untuk jenjang
                    ini.
                  </p>
                ) : (
                  <div
                    className={
                      roundRobinStandings.length > 1
                        ? "grid gap-4 md:grid-cols-2"
                        : "space-y-4"
                    }
                  >
                    {roundRobinStandings.map(
                      ({ group, top3, finishedCount, totalMatches }) => (
                        <div
                          key={group.id}
                          className="overflow-hidden rounded-xl border border-amber-200/80 bg-white"
                        >
                          <div className="flex items-center justify-between gap-2 border-b bg-[#F8FAFC] px-4 py-2.5">
                            <p className="text-sm font-bold text-[#2B2F36]">
                              {group.name}
                            </p>
                            <Badge variant="outline" className="text-[10px]">
                              {finishedCount}/{totalMatches} laga selesai
                            </Badge>
                          </div>
                          {top3.length === 0 ? (
                            <p className="px-4 py-4 text-xs text-muted-foreground">
                              Belum ada tim pada grup ini.
                            </p>
                          ) : (
                            <div className="divide-y">
                              {top3.map((row) => {
                                const gdFormatted =
                                  row.gd > 0 ? `+${row.gd}` : String(row.gd);
                                return (
                                  <div
                                    key={row.participantId}
                                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-semibold uppercase text-amber-800">
                                        Peringkat {row.rank}
                                      </p>
                                      <p className="truncate font-bold text-[#2B2F36]">
                                        {row.code} — {row.name}
                                      </p>
                                    </div>
                                    <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                                      <p className="font-bold text-[#2B468B]">
                                        {row.pts} PTS
                                      </p>
                                      <p className="text-[11px] text-muted-foreground">
                                        GD {gdFormatted}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-amber-200 bg-amber-50/40">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="size-4 text-amber-600" />
                  Juara Otomatis dari Bagan &amp; Bracket —{" "}
                  {activeCategory.name}
                </CardTitle>
                <CardDescription>
                  Jenjang ini memakai format{" "}
                  <strong>
                    {tournamentFormat === "GROUP_KNOCKOUT"
                      ? "Bracket (Fase Grup → Gugur)"
                      : "Bracket (Sistem Gugur)"}
                  </strong>{" "}
                  — Anda tidak perlu membuat aturan juara rubrik. Pemenang
                  ditetapkan otomatis dari hasil laga babak gugur di menu{" "}
                  <Link
                    href={`/events/${event.id}/bracket?categoryId=${activeCategory.id}`}
                    className="font-semibold text-[#2B468B] underline"
                  >
                    Bagan &amp; Bracket
                  </Link>
                  .
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-amber-200 bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase text-amber-800">
                    Juara 1
                  </p>
                  <p className="mt-1 font-bold text-[#2B2F36]">
                    {bracketPlacements.champion
                      ? `${bracketPlacements.champion.code} — ${bracketPlacements.champion.name}`
                      : "Menunggu hasil Final"}
                  </p>
                </div>
                <div className="rounded-lg border bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase text-slate-600">
                    Juara 2
                  </p>
                  <p className="mt-1 font-bold text-[#2B2F36]">
                    {bracketPlacements.runnerUp
                      ? `${bracketPlacements.runnerUp.code} — ${bracketPlacements.runnerUp.name}`
                      : "Menunggu hasil Final"}
                  </p>
                </div>
                <div className="rounded-lg border bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase text-slate-600">
                    Juara 3 Bersama
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#2B2F36]">
                    {bracketPlacements.semifinalists.length > 0
                      ? bracketPlacements.semifinalists
                          .map((s) => `${s.code} — ${s.name}`)
                          .join(", ")
                      : "Menunggu hasil Semifinal"}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <AwardManager
            eventId={event.id}
            categories={event.categories.map((c) => ({
              id: c.id,
              name: c.name,
              ruleCount: c._count.awardRules,
            }))}
            activeCategoryId={activeCategory.id}
            activeCategoryName={activeCategory.name}
            sections={(rubricConfig?.sections ?? []).map((s) => ({
              id: s.id,
              title: s.title,
            }))}
            rules={awardRules.map((r) => ({
              id: r.id,
              name: r.name,
              sourceType: normalizeAwardSourceType(r.sourceType),
              criteriaIds: parseCriteriaIds(r.criteriaIds),
              rankStart: r.rankStart,
              rankEnd: r.rankEnd,
              sortOrder: r.sortOrder,
            }))}
            computedAwards={computedAwards}
          />
        </div>
      )}

      <FavoriteAwardsManager
        eventId={event.id}
        categories={event.categories.map((c) => ({ id: c.id, name: c.name }))}
        participants={allParticipants.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          categoryId: p.categoryId,
          categoryName: p.category.name,
        }))}
        favoriteCategories={favoriteCategories.map((fc) => ({
          id: fc.id,
          name: fc.name,
          sourceType:
            fc.sourceType === "TICKET_SUPPORTER"
              ? "TICKET_SUPPORTER"
              : "IG_MANUAL",
          categoryId: fc.categoryId,
          rankEnd: fc.rankEnd,
          closedAtIso: fc.closedAt ? fc.closedAt.toISOString() : null,
          entries: fc.entries,
        }))}
        supporterLeaderboard={supporterLeaderboard}
        ticketingVoteEnabled={showSupporterLeaderboard}
      />
    </div>
  );
}
