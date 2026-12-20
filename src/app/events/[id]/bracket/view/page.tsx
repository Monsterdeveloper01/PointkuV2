import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GitFork, LayoutList, Trophy } from "lucide-react";
import { BroadcastBracketView } from "@/components/broadcast-bracket-view";
import { TournamentStandingsView } from "@/components/tournament-standings-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import {
  computeGroupStandings,
  normalizeTournamentFormat,
} from "@/modules/bracket/group-stage";

export const dynamic = "force-dynamic";

export default async function PublicBracketViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true } },
        },
      },
      modules: {
        where: { module: { slug: "bracket" } },
        take: 1,
      },
    },
  });

  if (!event) {
    notFound();
  }

  const bracketEnabled = event.modules.length > 0;
  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  const [participants, matches, tournamentGroups] =
    bracketEnabled && activeCategory
      ? await Promise.all([
          prisma.participant.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ code: "asc" }, { createdAt: "asc" }],
            select: { id: true, name: true, code: true },
          }),
          prisma.match.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
          }),
          prisma.tournamentGroup.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            include: {
              teams: { select: { participantId: true } },
            },
          }),
        ])
      : [[], [], []];

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const groupMatches = matches.filter((m) => m.stage === "GROUP");
  const knockoutMatches = matches.filter((m) => m.stage !== "GROUP");
  const isBracketCategory = activeCategory?.format === "BRACKET";
  const tournamentFormat = normalizeTournamentFormat(
    activeCategory?.tournamentFormat
  );
  const showGroupStage =
    isBracketCategory &&
    (tournamentFormat === "ROUND_ROBIN" ||
      tournamentFormat === "GROUP_KNOCKOUT");
  const showKnockoutStage =
    isBracketCategory &&
    (tournamentFormat === "KNOCKOUT" || tournamentFormat === "GROUP_KNOCKOUT");
  const highlightTopN =
    tournamentFormat === "GROUP_KNOCKOUT"
      ? (activeCategory?.advancePerGroup ?? 0)
      : 0;

  const standingsByGroup = showGroupStage
    ? tournamentGroups.map((group) => {
        const teams = group.teams
          .map((t) => participantMap.get(t.participantId))
          .filter((t): t is { id: string; name: string; code: string } =>
            Boolean(t)
          );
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
          pointsWin: activeCategory?.pointsWin ?? 3,
          pointsDraw: activeCategory?.pointsDraw ?? 1,
          pointsLoss: activeCategory?.pointsLoss ?? 0,
        });
        return {
          group,
          standings,
          matches: grpMatches,
        };
      })
    : [];

  const hasGroups = showGroupStage && tournamentGroups.length > 0;
  const hasKnockout = showKnockoutStage && knockoutMatches.length > 0;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="projector-hide -ml-2 gap-1.5"
        >
          <Link href="/leaderboard">
            <ArrowLeft className="size-4" />
            Pilih Lomba Lain
          </Link>
        </Button>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <GitFork className="size-6 text-[#2B468B]" />
              <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36] sm:text-3xl">
                Turnamen, Klasemen &amp; Bagan
              </h1>
            </div>
            <p className="text-sm text-muted-foreground">{event.title}</p>
          </div>
        </div>
      </div>

      {!bracketEnabled || !activeCategory ? (
        <Card>
          <CardHeader>
            <CardTitle>Bagan belum tersedia</CardTitle>
            <CardDescription>
              Event ini belum mengaktifkan atau mengisi bagan turnamen.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <Card className="projector-surface bg-white">
            <CardContent className="flex flex-wrap gap-2 py-4">
              {event.categories.map((cat) => {
                const isActive = cat.id === activeCategory.id;
                return (
                  <Button
                    key={cat.id}
                    asChild
                    size="sm"
                    variant={isActive ? "default" : "outline"}
                    className="gap-1.5"
                  >
                    <Link
                      href={`/events/${event.id}/bracket/view?categoryId=${cat.id}`}
                    >
                      {cat.name}
                      <Badge
                        variant={isActive ? "secondary" : "outline"}
                        className="text-[10px]"
                      >
                        {cat._count.participants}
                      </Badge>
                    </Link>
                  </Button>
                );
              })}
            </CardContent>
          </Card>

          {!isBracketCategory ? (
            <Card className="projector-surface bg-white">
              <CardHeader>
                <CardTitle>
                  {activeCategory.name} — Format Penilaian Rubrik
                </CardTitle>
                <CardDescription>
                  Jenjang ini menggunakan sistem penilaian Rubrik / Juri, bukan
                  bagan turnamen.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/events/${event.id}/leaderboard?categoryId=${activeCategory.id}`}
                  >
                    Lihat Live Leaderboard
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {hasGroups ? (
                <Card className="projector-surface bg-white">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <LayoutList className="size-5 text-[#2B468B]" />
                        <CardTitle>
                          Klasemen{" "}
                          {tournamentFormat === "ROUND_ROBIN"
                            ? "Liga / Round-Robin"
                            : "Fase Grup"}{" "}
                          — {activeCategory.name}
                        </CardTitle>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {tournamentFormat === "ROUND_ROBIN"
                          ? "Liga / Round-Robin"
                          : "Fase Grup → Gugur"}
                      </Badge>
                    </div>
                    <CardDescription>
                      Sistem poin: Menang {activeCategory.pointsWin} · Seri{" "}
                      {activeCategory.pointsDraw} · Kalah{" "}
                      {activeCategory.pointsLoss}.
                      {highlightTopN > 0
                        ? ` Top ${highlightTopN} tim per grup lolos ke babak gugur.`
                        : ""}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div
                      className={
                        standingsByGroup.length > 1
                          ? "grid gap-5 lg:grid-cols-2"
                          : "space-y-5"
                      }
                    >
                      {standingsByGroup.map(({ group, standings, matches: grpMatches }) => (
                        <div key={group.id} className="space-y-3">
                          <TournamentStandingsView
                            title={group.name}
                            standings={standings}
                            highlightTopN={highlightTopN}
                          />

                          {grpMatches.length > 0 ? (
                            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                Jadwal &amp; Hasil ({grpMatches.length})
                              </p>
                              <div className="divide-y divide-slate-200/80">
                                {grpMatches.map((m) => {
                                  const teamA = m.participantAId
                                    ? participantMap.get(m.participantAId)
                                    : null;
                                  const teamB = m.participantBId
                                    ? participantMap.get(m.participantBId)
                                    : null;
                                  const isLive = m.status === "LIVE";
                                  const isFinished = m.status === "FINISHED";
                                  const isDrawResult =
                                    isFinished &&
                                    (m.isDraw ||
                                      (m.scoreA !== null &&
                                        m.scoreB !== null &&
                                        m.scoreA === m.scoreB));

                                  return (
                                    <div
                                      key={m.id}
                                      className="flex items-center justify-between gap-2 py-2 text-xs"
                                    >
                                      <div className="min-w-0 flex-1 truncate font-medium text-[#2B2F36]">
                                        <span
                                          className={
                                            isFinished && m.winnerId === m.participantAId
                                              ? "font-bold text-[#2B468B]"
                                              : ""
                                          }
                                        >
                                          {teamA?.name ?? "TBD"}
                                        </span>
                                        <span className="mx-1.5 text-muted-foreground">
                                          vs
                                        </span>
                                        <span
                                          className={
                                            isFinished && m.winnerId === m.participantBId
                                              ? "font-bold text-[#2B468B]"
                                              : ""
                                          }
                                        >
                                          {teamB?.name ?? "TBD"}
                                        </span>
                                      </div>

                                      <div className="flex shrink-0 items-center gap-1.5">
                                        {m.scoreA !== null && m.scoreB !== null ? (
                                          <span className="rounded bg-white px-2 py-0.5 font-mono font-bold tabular-nums text-[#2B2F36] ring-1 ring-slate-200">
                                            {m.scoreA}–{m.scoreB}
                                          </span>
                                        ) : (
                                          <span className="font-mono text-[11px] text-muted-foreground">
                                            R{m.round}
                                          </span>
                                        )}

                                        {isLive ? (
                                          <Badge className="bg-[#D6000D] px-1.5 py-0 text-[10px] text-white">
                                            LIVE
                                          </Badge>
                                        ) : isDrawResult ? (
                                          <Badge
                                            variant="outline"
                                            className="border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-700"
                                          >
                                            Seri
                                          </Badge>
                                        ) : isFinished ? (
                                          <Badge
                                            variant="outline"
                                            className="border-emerald-200 bg-emerald-50 px-1.5 py-0 text-[10px] text-emerald-700"
                                          >
                                            Selesai
                                          </Badge>
                                        ) : null}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : showGroupStage ? (
                <Card className="projector-surface bg-white">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Grup &amp; Jadwal Belum Dibuat
                    </CardTitle>
                    <CardDescription>
                      Panitia belum membagi tim ke dalam grup untuk format{" "}
                      {tournamentFormat === "ROUND_ROBIN"
                        ? "Liga / Round-Robin"
                        : "Fase Grup → Gugur"}
                      .
                    </CardDescription>
                  </CardHeader>
                </Card>
              ) : null}

              {hasKnockout ? (
                <Card className="projector-surface bg-white">
                  <CardHeader>
                    <CardTitle>Bagan Gugur — {activeCategory.name}</CardTitle>
                    <CardDescription>
                      Geser ke samping di HP untuk melihat seluruh ronde hingga Final.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BroadcastBracketView
                      eventTitle={event.title}
                      categoryName={activeCategory.name}
                      categories={event.categories.map((cat) => ({
                        id: cat.id,
                        name: cat.name,
                        href: `/events/${event.id}/bracket/view?categoryId=${cat.id}`,
                      }))}
                      activeCategoryId={activeCategory.id}
                      matches={knockoutMatches.map((m) => ({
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
                      }))}
                      participants={participants}
                    />
                  </CardContent>
                </Card>
              ) : tournamentFormat === "ROUND_ROBIN" ? (
                hasGroups ? (
                  <Card className="projector-surface bg-white">
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <Trophy className="size-5 text-[#2B468B]" />
                        <CardTitle className="text-base">
                          Format Liga / Round-Robin
                        </CardTitle>
                      </div>
                      <CardDescription>
                        Kategori {activeCategory.name} menggunakan format Liga tanpa
                        babak gugur. Peringkat dan juara ditentukan langsung dari
                        klasemen akhir di atas.
                      </CardDescription>
                    </CardHeader>
                  </Card>
                ) : null
              ) : tournamentFormat === "GROUP_KNOCKOUT" ? (
                <Card className="projector-surface bg-white">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Babak Gugur Belum Dimulai
                    </CardTitle>
                    <CardDescription>
                      Bagan gugur akan tampil otomatis setelah panitia mengirimkan
                      tim terbaik dari fase grup ke babak gugur.
                    </CardDescription>
                  </CardHeader>
                </Card>
              ) : (
                <Card className="projector-surface bg-white">
                  <CardHeader>
                    <CardTitle>Bagan — {activeCategory.name}</CardTitle>
                    <CardDescription>
                      Belum ada pertandingan yang dijadwalkan untuk kategori ini.
                    </CardDescription>
                  </CardHeader>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
