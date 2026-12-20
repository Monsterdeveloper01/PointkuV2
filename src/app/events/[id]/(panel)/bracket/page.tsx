import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  GitFork,
  ScrollText,
  Table2,
  Trophy,
} from "lucide-react";
import { BracketManager } from "@/components/bracket-manager";
import { TournamentGroupManager } from "@/components/tournament-group-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import {
  computeGroupStandings,
  normalizeTournamentFormat,
  type GroupStandingRow,
} from "@/modules/bracket/group-stage";

export const dynamic = "force-dynamic";

export default async function EventBracketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string; tab?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId, tab: requestedTab } =
    await searchParams;
  const user = await requireUser(`/events/${id}/bracket`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "bracket" } },
        take: 1,
      },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true, matches: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const bracketEnabled = event.modules.length > 0;
  const bracketCategories = event.categories.filter(
    (c) => c.format === "BRACKET"
  );
  const activeCategory =
    bracketCategories.find((c) => c.id === requestedCategoryId) ??
    bracketCategories[0] ??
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
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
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
        ])
      : [[], [], []];

  const tournamentFormat = normalizeTournamentFormat(
    activeCategory?.tournamentFormat
  );
  const activeTab: "groups" | "bracket" =
    requestedTab === "groups" || requestedTab === "bracket"
      ? requestedTab
      : tournamentFormat === "KNOCKOUT"
        ? "bracket"
        : "groups";

  const groupMatches = matches.filter((m) => m.stage === "GROUP");
  const knockoutMatches = matches.filter((m) => m.stage !== "GROUP");
  const hasAllGroupMatchesFinished =
    groupMatches.length > 0 &&
    groupMatches.every((m) => m.status === "FINISHED");
  const bracketPlacements = deriveBracketPlacements(
    knockoutMatches,
    participants
  );
  const isKnockoutFinished = Boolean(bracketPlacements.champion);

  const formattedGroups = tournamentGroups.map((g) => ({
    id: g.id,
    name: g.name,
    sortOrder: g.sortOrder,
    teams: g.teams
      .map((t) => t.participant)
      .sort((a, b) => a.code.localeCompare(b.code)),
  }));

  const standingsByGroup: Record<string, GroupStandingRow[]> = {};
  if (activeCategory) {
    for (const g of formattedGroups) {
      standingsByGroup[g.id] = computeGroupStandings({
        teams: g.teams,
        matches: groupMatches
          .filter((m) => m.groupId === g.id)
          .map((m) => ({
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
        pointsWin: activeCategory.pointsWin,
        pointsDraw: activeCategory.pointsDraw,
        pointsLoss: activeCategory.pointsLoss,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Turnamen, Liga &amp; Bracket
        </h1>
        <p className="text-sm text-muted-foreground">
          Kelola format gugur langsung, liga round-robin, maupun fase grup ke
          babak gugur dalam satu tempat.
        </p>
      </div>

      {!bracketEnabled ? (
        <Card>
          <CardHeader>
            <CardTitle>Modul Turnamen, Liga &amp; Bracket tidak aktif</CardTitle>
            <CardDescription>
              Event ini tidak mengaktifkan modul Bagan &amp; Bracket Turnamen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${event.id}`}>Kembali ke Ringkasan</Link>
            </Button>
          </CardContent>
        </Card>
      ) : !activeCategory ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {event.categories.length === 0
                ? "Belum ada Jenjang / Divisi"
                : "Belum ada jenjang berformat Bracket"}
            </CardTitle>
            <CardDescription>
              {event.categories.length === 0
                ? "Tambahkan jenjang terlebih dahulu sebelum membuat bagan turnamen."
                : "Ubah kolom Format Lomba jenjang (misal: SD) menjadi 'Bracket (Sistem Gugur)' di menu Jenjang / Divisi."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Atur Jenjang / Format
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Category Picker + Active Format Badge (configured in Categories) */}
          <Card className="bg-white">
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      Jenjang: {activeCategory.name}
                    </CardTitle>
                    <Badge className="bg-[#EEF2FA] text-[#2B468B] hover:bg-[#EEF2FA]">
                      {tournamentFormat === "ROUND_ROBIN"
                        ? "Liga / Round-Robin"
                        : tournamentFormat === "GROUP_KNOCKOUT"
                          ? "Fase Grup → Gugur"
                          : "Gugur Langsung"}
                    </Badge>
                  </div>
                  <CardDescription>
                    Format turnamen mengikuti pengaturan di{" "}
                    <Link
                      href={`/events/${event.id}/categories`}
                      className="font-medium text-[#2B468B] underline-offset-2 hover:underline"
                    >
                      Jenjang / Divisi
                    </Link>
                    .
                  </CardDescription>
                </div>
                {bracketCategories.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {bracketCategories.map((cat) => {
                      const isActive = cat.id === activeCategory.id;
                      const catTab =
                        cat.tournamentFormat === "KNOCKOUT"
                          ? "bracket"
                          : "groups";
                      return (
                        <Button
                          key={cat.id}
                          asChild
                          size="sm"
                          variant={isActive ? "default" : "outline"}
                          className={
                            isActive
                              ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                              : "gap-1.5"
                          }
                        >
                          <Link
                            href={`/events/${event.id}/bracket?categoryId=${cat.id}&tab=${catTab}`}
                          >
                            {cat.name}
                            <Badge
                              variant={isActive ? "secondary" : "outline"}
                              className="text-[10px]"
                            >
                              {cat._count.participants} tim
                            </Badge>
                          </Link>
                        </Button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </CardHeader>
          </Card>

          {/* Completion / Next-Step Status Banner */}
          {tournamentFormat !== "ROUND_ROBIN" && isKnockoutFinished ? (
            <div className="space-y-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-5 shadow-xs">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <Trophy className="size-5" />
                  </div>
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-950 sm:text-base">
                      Turnamen Selesai! Pemenang {activeCategory.name} Sudah
                      Keluar
                    </p>
                    <p className="text-xs text-emerald-900/80">
                      Seluruh laga babak gugur telah selesai. Hasil otomatis
                      sinkron ke Juara &amp; Peringkat, Berita Acara, dan
                      E-Sertifikat.
                    </p>
                  </div>
                </div>
                <Badge className="w-fit shrink-0 gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                  <CheckCircle2 className="size-3.5" />
                  Hasil Final
                </Badge>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    Juara 1
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#2B2F36]">
                    {bracketPlacements.champion
                      ? `${bracketPlacements.champion.code} — ${bracketPlacements.champion.name}`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Juara 2
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#2B2F36]">
                    {bracketPlacements.runnerUp
                      ? `${bracketPlacements.runnerUp.code} — ${bracketPlacements.runnerUp.name}`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Juara 3 Bersama
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[#2B2F36]">
                    {bracketPlacements.semifinalists.length > 0
                      ? bracketPlacements.semifinalists
                          .map((s) => `${s.code} — ${s.name}`)
                          .join(", ")
                      : "—"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  asChild
                  size="sm"
                  className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                >
                  <Link
                    href={`/events/${event.id}/awards?categoryId=${activeCategory.id}`}
                  >
                    Lihat Juara &amp; Peringkat
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="gap-1.5 bg-white">
                  <Link href={`/events/${event.id}/reports`}>
                    <FileText className="size-3.5" />
                    Berita Acara
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="gap-1.5 bg-white">
                  <Link href={`/events/${event.id}/certificates`}>
                    <ScrollText className="size-3.5" />
                    E-Sertifikat
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="gap-1.5 bg-white">
                  <Link
                    href={`/events/${event.id}/bracket/view?categoryId=${activeCategory.id}`}
                    target="_blank"
                  >
                    <ExternalLink className="size-3.5" />
                    Layar Publik
                  </Link>
                </Button>
              </div>
            </div>
          ) : tournamentFormat === "ROUND_ROBIN" &&
            hasAllGroupMatchesFinished ? (
            <div className="space-y-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <Trophy className="size-5" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-emerald-950 sm:text-base">
                      Seluruh Laga Liga / Round-Robin Selesai!
                    </p>
                    <p className="text-xs text-emerald-900/80">
                      Peringkat akhir {activeCategory.name} sudah final sesuai
                      urutan klasemen (PTS → GD → GF).
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="gap-1.5 bg-white"
                >
                  <Link
                    href={`/events/${event.id}/bracket/view?categoryId=${activeCategory.id}`}
                    target="_blank"
                  >
                    <ExternalLink className="size-3.5" />
                    Lihat Layar Publik
                  </Link>
                </Button>
              </div>
              {formattedGroups.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {formattedGroups.map((g) => {
                    const leader = standingsByGroup[g.id]?.[0];
                    return (
                      <div
                        key={g.id}
                        className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs"
                      >
                        <p className="font-bold uppercase tracking-wider text-emerald-700">
                          Peringkat 1 — {g.name}
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#2B2F36]">
                          {leader
                            ? `${leader.code} — ${leader.name} (${leader.pts} pts)`
                            : "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : tournamentFormat === "GROUP_KNOCKOUT" &&
            hasAllGroupMatchesFinished &&
            !isKnockoutFinished ? (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#2B468B]/30 bg-[#EEF2FA] p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#2B468B] text-white">
                  <CheckCircle2 className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#2B2F36]">
                    Seluruh Laga Fase Grup Selesai!
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {knockoutMatches.length > 0
                      ? "Bagan gugur sudah siap — lanjutkan input skor hingga Final untuk menentukan juara."
                      : "Klik tombol 'Kirim Tim Lolos ke Bracket' di bawah untuk otomatis membuat bagan babak gugur."}
                  </p>
                </div>
              </div>
              {knockoutMatches.length > 0 ? (
                <Button
                  asChild
                  size="sm"
                  className="shrink-0 gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                >
                  <Link
                    href={`/events/${event.id}/bracket?categoryId=${activeCategory.id}&tab=bracket`}
                  >
                    Buka Bagan Gugur
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : null}

          {/* Show tabs strictly matching the selected format */}
          {tournamentFormat === "GROUP_KNOCKOUT" ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              <Button
                asChild
                size="sm"
                variant={activeTab === "groups" ? "default" : "outline"}
                className={
                  activeTab === "groups"
                    ? "gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
                    : "gap-2 text-[#2B2F36]"
                }
              >
                <Link
                  href={`/events/${event.id}/bracket?categoryId=${activeCategory.id}&tab=groups`}
                >
                  <Table2 className="size-4" />
                  Klasemen &amp; Jadwal Grup
                  {formattedGroups.length > 0 ? (
                    <Badge
                      variant={activeTab === "groups" ? "secondary" : "outline"}
                      className="text-[10px]"
                    >
                      {formattedGroups.length} grup
                    </Badge>
                  ) : null}
                </Link>
              </Button>

              <Button
                asChild
                size="sm"
                variant={activeTab === "bracket" ? "default" : "outline"}
                className={
                  activeTab === "bracket"
                    ? "gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
                    : "gap-2 text-[#2B2F36]"
                }
              >
                <Link
                  href={`/events/${event.id}/bracket?categoryId=${activeCategory.id}&tab=bracket`}
                >
                  <GitFork className="size-4" />
                  Bagan Gugur (Bracket)
                  {knockoutMatches.length > 0 ? (
                    <Badge
                      variant={
                        activeTab === "bracket" ? "secondary" : "outline"
                      }
                      className="text-[10px]"
                    >
                      {knockoutMatches.length} laga
                    </Badge>
                  ) : null}
                </Link>
              </Button>
            </div>
          ) : null}

          {(tournamentFormat === "ROUND_ROBIN" ||
            (tournamentFormat === "GROUP_KNOCKOUT" && activeTab === "groups")) ? (
            <div className="space-y-6">
              <TournamentGroupManager
                key={activeCategory.id}
                eventId={event.id}
                categoryId={activeCategory.id}
                categoryName={activeCategory.name}
                settings={{
                  tournamentFormat,
                  pointsWin: activeCategory.pointsWin,
                  pointsDraw: activeCategory.pointsDraw,
                  pointsLoss: activeCategory.pointsLoss,
                  advancePerGroup: activeCategory.advancePerGroup,
                }}
                participants={participants}
                groups={formattedGroups}
                groupMatches={groupMatches.map((m) => ({
                  id: m.id,
                  groupId: m.groupId,
                  round: m.round,
                  matchOrder: m.matchOrder,
                  participantAId: m.participantAId,
                  participantBId: m.participantBId,
                  scoreA: m.scoreA,
                  scoreB: m.scoreB,
                  isDraw: m.isDraw,
                  status: m.status,
                  winnerId: m.winnerId,
                }))}
                standingsByGroup={standingsByGroup}
              />
            </div>
          ) : (
            <BracketManager
              key={activeCategory.id}
              eventId={event.id}
              activeCategoryId={activeCategory.id}
              categories={bracketCategories.map((c) => ({
                id: c.id,
                name: c.name,
                participantCount: c._count.participants,
                matchCount: c._count.matches,
              }))}
              participants={participants}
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
            />
          )}
        </div>
      )}
    </div>
  );
}
