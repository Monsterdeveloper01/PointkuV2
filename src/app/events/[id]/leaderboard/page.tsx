import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, EyeOff, GitFork, LayoutList, Trophy } from "lucide-react";
import { BroadcastBracketView } from "@/components/broadcast-bracket-view";
import { AutoRefreshControl } from "@/components/auto-refresh";
import { LeaderboardViewTabs } from "@/components/leaderboard-view-tabs";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import {
  computeGroupStandings,
  normalizeTournamentFormat,
} from "@/modules/bracket/group-stage";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import { getLeaderboardPublicState } from "@/modules/leaderboard/visibility";
import {
  applyPenaltyToScore,
  groupPenaltiesByParticipant,
} from "@/modules/rubric/penalty";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function EventLeaderboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const currentUser = await getCurrentUser();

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
        where: { module: { slug: { in: ["leaderboard", "rubric", "bracket"] } } },
        include: { module: { select: { slug: true } } },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const isOwner =
    currentUser !== null &&
    (event.userId === currentUser.id || event.userId === null);
  const leaderboardModule = event.modules.find(
    (m) => m.module.slug === "leaderboard"
  );
  const rubricModule = event.modules.find((m) => m.module.slug === "rubric");
  const leaderboardEnabled = Boolean(leaderboardModule);
  const publicState = leaderboardModule
    ? getLeaderboardPublicState(leaderboardModule.config)
    : { open: false as const, reason: "CLOSED" as const, publishAt: null };
  const canView = isOwner || publicState.open;

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  const [
    participants,
    scores,
    bracketMatches,
    tournamentGroups,
    penaltyLogs,
    awardRules,
  ] =
    leaderboardEnabled && canView && activeCategory
      ? await Promise.all([
          prisma.participant.findMany({
            where: {
              eventId: event.id,
              categoryId: activeCategory.id,
            },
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
          prisma.match.findMany({
            where: {
              eventId: event.id,
              categoryId: activeCategory.id,
            },
            orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
          }),
          prisma.tournamentGroup.findMany({
            where: {
              eventId: event.id,
              categoryId: activeCategory.id,
            },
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
          }),
          prisma.penaltyLog.findMany({
            where: {
              eventId: event.id,
              categoryId: activeCategory.id,
            },
            orderBy: { createdAt: "desc" },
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
            where: {
              eventId: event.id,
              categoryId: activeCategory.id,
            },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          }),
        ])
      : [[], [], [], [], [], []];

  const isBracketCategory = activeCategory?.format === "BRACKET";
  const tournamentFormat = normalizeTournamentFormat(
    activeCategory?.tournamentFormat
  );
  const groupMatches = bracketMatches.filter((m) => m.stage === "GROUP");
  const knockoutMatches = bracketMatches.filter((m) => m.stage !== "GROUP");
  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const highlightTopN =
    tournamentFormat === "GROUP_KNOCKOUT"
      ? (activeCategory?.advancePerGroup ?? 0)
      : 0;

  const standingsByGroup =
    isBracketCategory &&
    activeCategory &&
    (tournamentFormat === "ROUND_ROBIN" || tournamentFormat === "GROUP_KNOCKOUT")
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
          const recentMatches = grpMatches
            .filter((m) => m.status === "LIVE" || m.status === "FINISHED")
            .sort((a, b) => {
              if (a.status === "LIVE" && b.status !== "LIVE") return -1;
              if (b.status === "LIVE" && a.status !== "LIVE") return 1;
              return b.updatedAt.getTime() - a.updatedAt.getTime();
            })
            .slice(0, 6);
          return {
            group,
            standings,
            recentMatches,
          };
        })
      : [];

  const activeRubricConfig =
    rubricModule && activeCategory
      ? getCategoryRubricConfig(rubricModule.config, activeCategory.id)
      : null;
  const computedAwards =
    activeCategory && awardRules.length > 0
      ? computeAwardsForCategory({
          rules: awardRules,
          participants,
          scores,
          penaltyLogs,
          rubricConfig: activeRubricConfig,
        })
      : [];
  const rawRows = aggregateLeaderboardByCriteria(
    participants,
    scores,
    activeRubricConfig
  );
  const penaltiesByParticipant = groupPenaltiesByParticipant(penaltyLogs);
  const showPenaltyCols = Boolean(rubricModule);

  const rows = rawRows
    .map((r) => {
      const penaltyEntry = penaltiesByParticipant.get(r.participantId);
      const totalDeduction = penaltyEntry?.totalDeduction ?? 0;
      const finalScore =
        r.averageScore !== null
          ? applyPenaltyToScore(r.averageScore, totalDeduction)
          : null;
      return {
        ...r,
        totalDeduction,
        finalScore,
      };
    })
    .sort((a, b) => {
      if (a.finalScore === null && b.finalScore === null) {
        return a.participantCode.localeCompare(b.participantCode);
      }
      if (a.finalScore === null) return 1;
      if (b.finalScore === null) return -1;
      if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
      return a.participantCode.localeCompare(b.participantCode);
    })
    .map((r, idx, list) => {
      if (r.finalScore === null) return { ...r, rank: 0 };
      let rank = idx + 1;
      if (idx > 0 && list[idx - 1].finalScore === r.finalScore) {
        rank = idx;
      }
      return { ...r, rank };
    });

  // Proper dense/competition rank assignment on ties
  let currentRank = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].finalScore === null) {
      rows[i].rank = 0;
      continue;
    }
    if (i > 0 && rows[i - 1].finalScore === rows[i].finalScore) {
      rows[i].rank = currentRank;
    } else {
      currentRank = i + 1;
      rows[i].rank = currentRank;
    }
  }
  const scoredParticipants = rows.filter((r) => r.averageScore !== null).length;
  const activeJudges = new Set(
    scores.map((s) => s.judgeName.trim().toLowerCase())
  ).size;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="projector-hide -ml-2 gap-1.5"
        >
          <Link href={isOwner ? `/events/${event.id}` : "/leaderboard"}>
            <ArrowLeft className="size-4" />
            {isOwner
              ? "Kembali ke Dashboard Panitia"
              : "Pilih Lomba Lain"}
          </Link>
        </Button>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Trophy className="size-6 text-primary" />
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Leaderboard per Jenjang
              </h1>
            </div>
            <p className="text-sm text-muted-foreground">{event.title}</p>
          </div>
          <AutoRefreshControl intervalSeconds={12} />
        </div>
      </div>

      {!leaderboardEnabled ? (
        <Card>
          <CardHeader>
            <CardTitle>Modul Live Leaderboard tidak aktif</CardTitle>
            <CardDescription>
              Event ini tidak mengaktifkan modul Live Leaderboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={isOwner ? `/events/${event.id}` : "/leaderboard"}>
                Kembali
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : !canView ? (
        <Card className="mx-auto max-w-lg text-center">
          <CardHeader className="space-y-3 py-10">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#EEF2FA] text-[#2B468B]">
              {publicState.reason === "SCHEDULED" ? (
                <Clock className="size-6" />
              ) : (
                <EyeOff className="size-6" />
              )}
            </div>
            <CardTitle>
              {publicState.reason === "SCHEDULED"
                ? "Live Leaderboard Belum Dibuka"
                : "Leaderboard Sedang Ditutup"}
            </CardTitle>
            <CardDescription>
              {publicState.reason === "SCHEDULED" && publicState.publishAt
                ? `Panitia menjadwalkan papan peringkat ini terbuka otomatis pada ${new Intl.DateTimeFormat(
                    "id-ID",
                    { dateStyle: "long", timeStyle: "short" }
                  ).format(new Date(publicState.publishAt))}.`
                : "Panitia sementara menyembunyikan papan peringkat lomba ini dari publik. Silakan cek kembali nanti."}
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-10">
            <Button asChild variant="outline" size="sm">
              <Link href="/leaderboard">Lihat Lomba Lainnya</Link>
            </Button>
          </CardContent>
        </Card>
      ) : !activeCategory ? (
        <Card>
          <CardHeader>
            <CardTitle>Belum ada Jenjang / Divisi</CardTitle>
            <CardDescription>
              Tambahkan jenjang terlebih dahulu di Dashboard Panitia untuk
              menampilkan peringkat terpisah.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}`}>Kembali ke Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {isOwner && !publicState.open ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <span>
                <strong>Mode Pratinjau Panitia:</strong>{" "}
                {publicState.reason === "SCHEDULED" && publicState.publishAt
                  ? `Leaderboard dijadwalkan terbuka otomatis untuk publik pada ${new Intl.DateTimeFormat(
                      "id-ID",
                      { dateStyle: "medium", timeStyle: "short" }
                    ).format(new Date(publicState.publishAt))}.`
                  : "Leaderboard saat ini disembunyikan dari publik."}
              </span>
              <Button asChild variant="outline" size="sm" className="bg-white">
                <Link href={`/events/${event.id}`}>Atur Akses Publik</Link>
              </Button>
            </div>
          ) : null}

          <Card className="projector-surface bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Filter Jenjang / Divisi</CardTitle>
              <CardDescription>
                Peringkat dan nilai antar jenjang dipisahkan sepenuhnya.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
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
                      href={`/events/${event.id}/leaderboard?categoryId=${cat.id}`}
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

          {isBracketCategory ? (
            <div className="space-y-6">
              {tournamentFormat === "ROUND_ROBIN" ||
              tournamentFormat === "GROUP_KNOCKOUT" ? (
                standingsByGroup.length === 0 ? (
                  <Card className="projector-surface bg-white">
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <LayoutList className="size-5 text-[#2B468B]" />
                        <CardTitle>
                          Klasemen Fase Grup — {activeCategory.name}
                        </CardTitle>
                      </div>
                      <CardDescription>
                        Grup dan jadwal pertandingan untuk format{" "}
                        {tournamentFormat === "ROUND_ROBIN"
                          ? "Liga / Round-Robin"
                          : "Fase Grup → Gugur"}{" "}
                        belum dibuat oleh panitia.
                      </CardDescription>
                    </CardHeader>
                  </Card>
                ) : (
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
                    <CardContent>
                      <div
                        className={
                          standingsByGroup.length > 1
                            ? "grid gap-5 lg:grid-cols-2"
                            : "space-y-5"
                        }
                      >
                        {standingsByGroup.map(
                          ({ group, standings, recentMatches }) => (
                            <div key={group.id} className="space-y-3">
                              <TournamentStandingsView
                                title={group.name}
                                standings={standings}
                                highlightTopN={highlightTopN}
                              />

                              {recentMatches.length > 0 ? (
                                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                                    Laga Live &amp; Selesai ({recentMatches.length})
                                  </p>
                                  <div className="divide-y divide-slate-200/80">
                                    {recentMatches.map((m) => {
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
                                                isFinished &&
                                                m.winnerId === m.participantAId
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
                                                isFinished &&
                                                m.winnerId === m.participantBId
                                                  ? "font-bold text-[#2B468B]"
                                                  : ""
                                              }
                                            >
                                              {teamB?.name ?? "TBD"}
                                            </span>
                                          </div>

                                          <div className="flex shrink-0 items-center gap-1.5">
                                            {m.scoreA !== null &&
                                            m.scoreB !== null ? (
                                              <span className="rounded bg-white px-2 py-0.5 font-mono font-bold tabular-nums text-[#2B2F36] ring-1 ring-slate-200">
                                                {m.scoreA}–{m.scoreB}
                                              </span>
                                            ) : null}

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
                                            ) : (
                                              <Badge
                                                variant="outline"
                                                className="border-emerald-200 bg-emerald-50 px-1.5 py-0 text-[10px] text-emerald-700"
                                              >
                                                Selesai
                                              </Badge>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          )
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              ) : null}

              {tournamentFormat === "KNOCKOUT" ||
              tournamentFormat === "GROUP_KNOCKOUT" ? (
                knockoutMatches.length > 0 ? (
                  <Card className="bg-white">
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <GitFork className="size-5 text-[#2B468B]" />
                        <CardTitle>
                          Bagan Babak Gugur — {activeCategory.name}
                        </CardTitle>
                      </div>
                      <CardDescription>
                        Klik <strong>Mode Proyektor</strong> untuk tampilan layar
                        panggung 16:9 dark broadcast.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <BroadcastBracketView
                        eventTitle={event.title}
                        categoryName={activeCategory.name}
                        categories={event.categories.map((cat) => ({
                          id: cat.id,
                          name: cat.name,
                          href: `/events/${event.id}/leaderboard?categoryId=${cat.id}`,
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
                ) : (
                  <Card className="projector-surface bg-white">
                    <CardHeader>
                      <div className="flex items-center gap-2">
                        <GitFork className="size-5 text-[#2B468B]" />
                        <CardTitle className="text-base">
                          Bagan babak gugur belum dibuat.
                        </CardTitle>
                      </div>
                      <CardDescription>
                        {tournamentFormat === "GROUP_KNOCKOUT"
                          ? "Bagan babak gugur akan tampil otomatis setelah panitia mengirimkan tim lolos dari fase grup."
                          : "Panitia belum membuat bagan pertandingan untuk jenjang ini."}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                )
              ) : null}
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>
                      Peserta ({activeCategory.name})
                    </CardDescription>
                    <CardTitle className="text-2xl tabular-nums">
                      {participants.length}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Sudah Dinilai</CardDescription>
                    <CardTitle className="text-2xl tabular-nums">
                      {scoredParticipants}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Juri Menilai Jenjang Ini</CardDescription>
                    <CardTitle className="text-2xl tabular-nums">
                      {activeJudges}
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              {(() => {
                const standingsCard = (
                  <Card className="projector-surface">
                    <CardHeader>
                      <CardTitle>
                        Peringkat — {activeCategory.name}
                      </CardTitle>
                      <CardDescription>
                        Nilai akhir setelah penalti dari seluruh juri di jenjang{" "}
                        <strong>{activeCategory.name}</strong>, diurutkan dari
                        tertinggi ke terendah.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {rows.length === 0 ? (
                        <p className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
                          Belum ada peserta terdaftar pada jenjang{" "}
                          <strong>{activeCategory.name}</strong>.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-md border">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="w-[72px] text-center">
                                  Rank
                                </TableHead>
                                <TableHead className="w-[96px]">Kode</TableHead>
                                <TableHead>Peserta</TableHead>
                                <TableHead>Rincian Juri</TableHead>
                                <TableHead className="w-[115px] text-right">
                                  Nilai Murni
                                </TableHead>
                                {showPenaltyCols ? (
                                  <TableHead className="w-[100px] text-right">
                                    Penalti
                                  </TableHead>
                                ) : null}
                                <TableHead className="w-[125px] text-right">
                                  Nilai Akhir
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {rows.map((row) => (
                                <TableRow key={row.participantId}>
                                  <TableCell className="text-center">
                                    {row.finalScore !== null ? (
                                      <Badge
                                        variant={row.rank <= 3 ? "default" : "secondary"}
                                        className="tabular-nums"
                                      >
                                        #{row.rank}
                                      </Badge>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">
                                        —
                                      </span>
                                    )}
                                  </TableCell>
                                  <TableCell className="font-mono text-xs">
                                    {row.participantCode}
                                  </TableCell>
                                  <TableCell className="font-medium">
                                    {row.participantName}
                                  </TableCell>
                                  <TableCell>
                                    {row.judgeScores.length === 0 ? (
                                      <span className="text-xs text-muted-foreground">
                                        Belum ada nilai
                                      </span>
                                    ) : (
                                      <div className="flex flex-wrap gap-1.5">
                                        {row.judgeScores.map((js) => (
                                          <Badge
                                            key={js.judgeName}
                                            variant="outline"
                                            className="text-xs font-normal tabular-nums"
                                          >
                                            {js.judgeName}: {js.totalScore.toFixed(2)}
                                          </Badge>
                                        ))}
                                      </div>
                                    )}
                                  </TableCell>
                                  <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                                    {row.averageScore !== null
                                      ? row.averageScore.toFixed(2)
                                      : "—"}
                                  </TableCell>
                                  {showPenaltyCols ? (
                                    <TableCell className="text-right text-sm font-medium tabular-nums">
                                      {row.totalDeduction > 0 ? (
                                        <span className="text-[#D6000D]">
                                          −{row.totalDeduction}
                                        </span>
                                      ) : (
                                        <span className="text-muted-foreground">
                                          —
                                        </span>
                                      )}
                                    </TableCell>
                                  ) : null}
                                  <TableCell className="text-right font-bold tabular-nums text-[#2B468B]">
                                    {row.finalScore !== null
                                      ? row.finalScore.toFixed(2)
                                      : "—"}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );

                if (computedAwards.length === 0) {
                  return standingsCard;
                }

                const awardsCard = (
                  <Card className="projector-surface">
                    <CardHeader>
                      <CardTitle>
                        Rekap Juara &amp; Gelar — {activeCategory.name}
                      </CardTitle>
                      <CardDescription>
                        Penetapan gelar juara otomatis berdasarkan aturan
                        panitia.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 md:grid-cols-2">
                      {computedAwards.map((award) => (
                        <div
                          key={award.ruleId}
                          className="overflow-hidden rounded-xl border bg-[#F8FAFC]"
                        >
                          <div className="flex items-center justify-between gap-2 border-b bg-white px-4 py-2.5">
                            <div>
                              <h3 className="text-sm font-bold text-[#2B468B]">
                                {award.name}
                              </h3>
                              <p className="text-[11px] text-muted-foreground">
                                {award.sourceLabel}
                              </p>
                            </div>
                          </div>
                          <div className="divide-y">
                            {award.winners.length === 0 ? (
                              <p className="px-4 py-4 text-xs text-muted-foreground">
                                Belum ada pemenang.
                              </p>
                            ) : (
                              award.winners.map((w) => (
                                <div
                                  key={`${award.ruleId}-${w.participantId}`}
                                  className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-xs font-semibold text-[#2B468B]">
                                        {w.titleLabel}
                                      </span>
                                      {w.isTied ? (
                                        <Badge
                                          variant="outline"
                                          className="border-amber-300 bg-amber-50 text-[10px] text-amber-800"
                                        >
                                          Seri
                                        </Badge>
                                      ) : null}
                                    </div>
                                    <p className="truncate font-medium text-[#2B2F36]">
                                      <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                                        {w.participantCode}
                                      </span>
                                      {w.participantName}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-bold tabular-nums text-[#2B2F36]">
                                    {w.score.toFixed(2)}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                );

                return (
                  <LeaderboardViewTabs
                    standingsContent={standingsCard}
                    awardsContent={awardsCard}
                  />
                );
              })()}
            </>
          )}
        </>
      )}
    </main>
  );
}
