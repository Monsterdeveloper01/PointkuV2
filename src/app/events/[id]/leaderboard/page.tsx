import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, EyeOff, Trophy } from "lucide-react";
import { BroadcastBracketView } from "@/components/broadcast-bracket-view";
import { AutoRefreshControl } from "@/components/auto-refresh";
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
import { aggregateLeaderboard } from "@/modules/leaderboard/aggregate";
import { getLeaderboardPublicState } from "@/modules/leaderboard/visibility";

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
        where: { module: { slug: "leaderboard" } },
        take: 1,
      },
    },
  });

  if (!event) {
    notFound();
  }

  const isOwner =
    currentUser !== null &&
    (event.userId === currentUser.id || event.userId === null);
  const leaderboardModule = event.modules[0];
  const leaderboardEnabled = Boolean(leaderboardModule);
  const publicState = leaderboardModule
    ? getLeaderboardPublicState(leaderboardModule.config)
    : { open: false as const, reason: "CLOSED" as const, publishAt: null };
  const canView = isOwner || publicState.open;

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  const [participants, scores, bracketMatches] =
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
        ])
      : [[], [], []];

  const rows = aggregateLeaderboard(participants, scores);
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

          {bracketMatches.length > 0 ? (
            <Card className="bg-white">
              <CardHeader>
                <CardTitle>
                  Bagan Turnamen — {activeCategory.name}
                </CardTitle>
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
                  matches={bracketMatches.map((m) => ({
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

              <Card className="projector-surface">
                <CardHeader>
                  <CardTitle>
                    Peringkat — {activeCategory.name}
                  </CardTitle>
                  <CardDescription>
                    Rata-rata skor berbobot dari seluruh juri di jenjang{" "}
                    <strong>{activeCategory.name}</strong>, diurutkan dari tertinggi
                    ke terendah.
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
                            <TableHead className="w-[80px] text-center">
                              Rank
                            </TableHead>
                            <TableHead className="w-[110px]">Kode</TableHead>
                            <TableHead>Peserta</TableHead>
                            <TableHead>Rincian Juri</TableHead>
                            <TableHead className="w-[140px] text-right">
                              Rata-rata Skor
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {rows.map((row) => (
                            <TableRow key={row.participantId}>
                              <TableCell className="text-center">
                                {row.averageScore !== null ? (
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
                              <TableCell className="text-right font-bold tabular-nums">
                                {row.averageScore !== null
                                  ? row.averageScore.toFixed(2)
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
            </>
          )}
        </>
      )}
    </main>
  );
}
