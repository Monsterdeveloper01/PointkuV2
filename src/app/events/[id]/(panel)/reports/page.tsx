import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText, Link2 } from "lucide-react";
import { PrintReportButton } from "@/components/print-report-button";
import { RecapLinkManager } from "@/components/recap-link-manager";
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
import {
  canJudgeAccessCategory,
  formatJudgeCriteriaSummary,
} from "@/core/judge-auth";
import { prisma } from "@/lib/prisma";
import { getRoundLabel } from "@/modules/bracket/generate";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import {
  applyPenaltyToScore,
  groupPenaltiesByParticipant,
} from "@/modules/rubric/penalty";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function EventReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string; tab?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId, tab } = await searchParams;
  const activeTab = tab === "recap" ? "recap" : "report";
  const user = await requireUser(`/events/${id}/reports`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      user: { select: { name: true, organizationName: true } },
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true, matches: true } },
        },
      },
      judges: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          categoryIds: true,
          criteriaAssignments: true,
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  const [participants, scores, matches, penaltyLogs, awardRules] = activeCategory
    ? await Promise.all([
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
        prisma.match.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id, stage: "KNOCKOUT" },
          orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
        }),
        prisma.penaltyLog.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: { createdAt: "asc" },
          include: {
            participant: { select: { code: true, name: true } },
          },
        }),
        prisma.awardRule.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
      ])
    : [[], [], [], [], []];

  const isBracketCategory = activeCategory?.format === "BRACKET";
  const activeRubricConfig = activeCategory
    ? getCategoryRubricConfig(event.modules[0]?.config, activeCategory.id)
    : null;
  const computedAwards =
    !isBracketCategory && activeCategory && awardRules.length > 0
      ? computeAwardsForCategory({
          rules: awardRules,
          participants,
          scores,
          penaltyLogs,
          rubricConfig: activeRubricConfig,
        })
      : [];
  const rawLeaderboardRows = aggregateLeaderboardByCriteria(
    participants,
    scores,
    activeRubricConfig
  );
  const penaltiesByParticipant = groupPenaltiesByParticipant(penaltyLogs);

  const leaderboardRows = rawLeaderboardRows
    .map((row) => {
      const totalDeduction =
        penaltiesByParticipant.get(row.participantId)?.totalDeduction ?? 0;
      const finalScore =
        row.averageScore !== null
          ? applyPenaltyToScore(row.averageScore, totalDeduction)
          : null;
      return { ...row, totalDeduction, finalScore };
    })
    .sort((a, b) => {
      if (a.finalScore === null && b.finalScore === null) {
        return a.participantCode.localeCompare(b.participantCode);
      }
      if (a.finalScore === null) return 1;
      if (b.finalScore === null) return -1;
      if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
      return a.participantCode.localeCompare(b.participantCode);
    });

  let reportRank = 0;
  for (let i = 0; i < leaderboardRows.length; i++) {
    if (leaderboardRows[i].finalScore === null) {
      leaderboardRows[i].rank = 0;
      continue;
    }
    if (i > 0 && leaderboardRows[i - 1].finalScore === leaderboardRows[i].finalScore) {
      leaderboardRows[i].rank = reportRank;
    } else {
      reportRank = i + 1;
      leaderboardRows[i].rank = reportRank;
    }
  }
  const activeSections = activeRubricConfig?.sections.map((s) => ({
    id: s.id,
    title: s.title,
  })) ?? [];
  const categoryJudges = activeCategory
    ? event.judges.filter((j) =>
        canJudgeAccessCategory(j.categoryIds, activeCategory.id)
      )
    : [];

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const totalRounds =
    matches.length > 0 ? Math.max(...matches.map((m) => m.round)) : 1;

  // Derive Juara 1, Juara 2, and Semifinalists via shared helper
  const bracketPlacements = deriveBracketPlacements(matches, participants);
  const champion = bracketPlacements.champion;
  const runnerUp = bracketPlacements.runnerUp;
  const semifinalists = bracketPlacements.semifinalists;

  const organizerName =
    event.user?.organizationName ?? user.organizationName ?? "Panitia Penyelenggara";
  const formattedDate = event.eventDate
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
        event.eventDate
      )
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
        new Date()
      );

  const excelUrl = activeCategory
    ? `/api/events/${event.id}/reports/excel?categoryId=${encodeURIComponent(
        activeCategory.id
      )}&type=${isBracketCategory ? "bracket" : "rubric"}`
    : "#";
  const dayName = new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(
    event.eventDate ?? new Date()
  );
  const docNumber = `BA/${(event.eventDate ?? new Date()).getFullYear()}/${event.judgePin}`;

  const allEventParticipants =
    activeTab === "recap"
      ? await prisma.participant.findMany({
          where: { eventId: event.id },
          orderBy: [{ category: { name: "asc" } }, { code: "asc" }],
          select: {
            id: true,
            name: true,
            code: true,
            categoryId: true,
            recapToken: true,
            category: { select: { name: true } },
          },
        })
      : [];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileText className="size-5 text-[#2B468B]" />
            <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
              Berita Acara &amp; Link Rekap
            </h1>
            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-50 text-emerald-700">
              Gratis / Bawaan
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Cetak Berita Acara resmi A4, export Excel, atau bagikan link rekap
            nilai privat per peserta/sekolah.
          </p>
        </div>

        {activeTab === "report" && activeCategory ? (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5 bg-white">
              <a href={excelUrl} download>
                <Download className="size-4 text-emerald-700" />
                Export Excel (.xlsx)
              </a>
            </Button>
            <PrintReportButton />
          </div>
        ) : null}
      </div>

      {/* Tab Switcher (hidden on print) */}
      <div className="no-print inline-flex rounded-lg border bg-white p-1 shadow-xs">
        <Button
          asChild
          size="sm"
          variant={activeTab === "report" ? "default" : "ghost"}
          className={
            activeTab === "report"
              ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              : "gap-1.5 text-muted-foreground"
          }
        >
          <Link
            href={
              activeCategory
                ? `/events/${event.id}/reports?categoryId=${encodeURIComponent(activeCategory.id)}`
                : `/events/${event.id}/reports`
            }
          >
            <FileText className="size-4" />
            Berita Acara &amp; Export
          </Link>
        </Button>
        <Button
          asChild
          size="sm"
          variant={activeTab === "recap" ? "default" : "ghost"}
          className={
            activeTab === "recap"
              ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              : "gap-1.5 text-muted-foreground"
          }
        >
          <Link href={`/events/${event.id}/reports?tab=recap`}>
            <Link2 className="size-4" />
            Link Rekap Peserta
          </Link>
        </Button>
      </div>

      {activeTab === "recap" ? (
        <RecapLinkManager
          eventId={event.id}
          eventTitle={event.title}
          initialSettings={{
            isRecapLinkEnabled: event.isRecapLinkEnabled,
            showJudgeNamesInRecap: event.showJudgeNamesInRecap,
            showJudgeNotesInRecap: event.showJudgeNotesInRecap,
          }}
          categories={event.categories.map((c) => ({
            id: c.id,
            name: c.name,
          }))}
          participants={allEventParticipants.map((p) => ({
            id: p.id,
            name: p.name,
            code: p.code,
            categoryId: p.categoryId,
            categoryName: p.category.name,
            recapToken: p.recapToken,
          }))}
        />
      ) : !activeCategory ? (
        <Card className="no-print">
          <CardHeader>
            <CardTitle>Belum ada Jenjang / Divisi</CardTitle>
            <CardDescription>
              Tambahkan jenjang terlebih dahulu sebelum mencetak berita acara.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Tambah Jenjang Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="no-print bg-white">
            <CardContent className="flex flex-wrap items-center gap-2 py-4">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">
                Pilih Jenjang:
              </span>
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
                      href={`/events/${event.id}/reports?categoryId=${cat.id}`}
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

          {/* A4 Print-Ready Berita Acara (Standar Dokumen Resmi Indonesia) */}
          <article className="print-sheet mx-auto max-w-[210mm] rounded-xl border bg-white p-8 font-serif text-[#111827] shadow-sm sm:p-12">
            {/* Kop Resmi dengan Garis Ganda */}
            <div className="border-b-[3px] border-double border-black pb-2.5 text-center print:pb-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-700">
                Panitia Pelaksana
              </p>
              <p className="mt-0.5 text-lg font-extrabold uppercase tracking-wide text-black print:text-base">
                {organizerName}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#2B468B] print:text-[13px]">
                {event.title}
              </p>
            </div>

            {/* Judul & Nomor Surat */}
            <div className="mt-5 text-center print:mt-3.5">
              <h2 className="text-base font-extrabold uppercase underline underline-offset-4 print:text-[14px]">
                BERITA ACARA HASIL PENILAIAN &amp; PENETAPAN JUARA
              </h2>
              <p className="mt-1 text-xs text-slate-700 print:mt-0.5">
                Nomor: {docNumber}
              </p>
            </div>

            {/* Paragraf Pembuka Resmi */}
            <p className="mt-5 text-justify text-[13px] leading-relaxed print:mt-3.5 print:text-[10pt] print:leading-[1.35]">
              Pada hari ini, <strong>{dayName}</strong>, tanggal{" "}
              <strong>{formattedDate}</strong>, bertempat di lokasi pelaksanaan{" "}
              <strong>{event.title}</strong>, kami yang bertanda tangan di bawah
              ini selaku Dewan Juri dan Panitia Pelaksana menyatakan bahwa
              seluruh rangkaian penilaian untuk jenjang/divisi{" "}
              <strong>{activeCategory.name}</strong> telah dilaksanakan secara
              tertib, objektif, dan profesional dengan hasil keputusan resmi
              sebagai berikut:
            </p>

            {/* Tabel Hasil */}
            {isBracketCategory ? (
              <div className="mt-5 space-y-4 print:mt-3.5 print:space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm print:text-[10pt]">
                    <thead>
                      <tr className="bg-[#F8FAFC] text-left">
                        <th className="w-44 whitespace-nowrap border border-slate-300 px-3 py-2 font-bold">
                          Predikat
                        </th>
                        <th className="w-24 whitespace-nowrap border border-slate-300 px-3 py-2 font-bold">
                          Kode
                        </th>
                        <th className="border border-slate-300 px-3 py-2 font-bold">
                          Nama Peserta / Tim
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-bold">
                          Juara 1
                        </td>
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-xs">
                          {champion?.code ?? "—"}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 font-semibold">
                          {champion?.name ?? "Belum ditentukan"}
                        </td>
                      </tr>
                      <tr>
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-bold">
                          Juara 2
                        </td>
                        <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-xs">
                          {runnerUp?.code ?? "—"}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 font-semibold">
                          {runnerUp?.name ?? "Belum ditentukan"}
                        </td>
                      </tr>
                      {semifinalists.length > 0 ? (
                        semifinalists.map((semi, idx) => (
                          <tr key={semi.id}>
                            <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-semibold">
                              Juara 3 Bersama ({idx + 1})
                            </td>
                            <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-xs">
                              {semi.code}
                            </td>
                            <td className="border border-slate-300 px-3 py-2">
                              {semi.name}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-semibold">
                            Juara 3 / Semifinalis
                          </td>
                          <td className="whitespace-nowrap border border-slate-300 px-3 py-2 font-mono text-xs">
                            —
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-muted-foreground">
                            —
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground print:mb-1 print:text-[9.5pt]">
                    Rincian Seluruh Pertandingan
                  </h3>
                  <table className="w-full border-collapse text-xs print:text-[9.5pt]">
                    <thead>
                      <tr className="bg-[#F8FAFC] text-left">
                        <th className="border border-slate-300 px-2.5 py-1.5">
                          Ronde
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5">
                          Tim A
                        </th>
                        <th className="w-20 border border-slate-300 px-2.5 py-1.5 text-center">
                          Skor
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5">
                          Tim B
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5">
                          Pemenang
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches.map((m) => {
                        const a = m.participantAId
                          ? participantMap.get(m.participantAId)?.name
                          : "BYE";
                        const b = m.participantBId
                          ? participantMap.get(m.participantBId)?.name
                          : "BYE";
                        const w = m.winnerId
                          ? participantMap.get(m.winnerId)?.name
                          : "—";
                        return (
                          <tr key={m.id}>
                            <td className="border border-slate-300 px-2.5 py-1.5">
                              {getRoundLabel(m.round, totalRounds)} #{m.matchOrder}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5">
                              {a}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono">
                              {m.scoreA ?? "—"} : {m.scoreB ?? "—"}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5">
                              {b}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                              {w}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-4 print:mt-3.5 print:space-y-3">
                {computedAwards.length > 0 ? (
                  <div className="overflow-x-auto">
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 print:mb-1 print:text-[9.5pt]">
                      Penetapan Juara &amp; Gelar Resmi
                    </h3>
                    <table className="w-full border-collapse text-sm print:text-[9.5pt]">
                      <thead>
                        <tr className="bg-[#F8FAFC] text-left">
                          <th className="w-40 border border-slate-300 px-2.5 py-1.5 font-bold">
                            Gelar / Juara
                          </th>
                          <th className="w-20 border border-slate-300 px-2.5 py-1.5 font-bold">
                            Kode
                          </th>
                          <th className="border border-slate-300 px-2.5 py-1.5 font-bold">
                            Nama Peserta / Tim
                          </th>
                          <th className="border border-slate-300 px-2.5 py-1.5 font-bold">
                            Sumber Nilai
                          </th>
                          <th className="w-24 border border-slate-300 px-2.5 py-1.5 text-right font-bold">
                            Skor
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {computedAwards.flatMap((award) =>
                          award.winners.length === 0
                            ? [
                                <tr key={`empty-${award.ruleId}`}>
                                  <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                                    {award.name}
                                  </td>
                                  <td
                                    colSpan={4}
                                    className="border border-slate-300 px-2.5 py-1.5 text-xs text-muted-foreground"
                                  >
                                    Belum ada peserta yang memenuhi rentang
                                    peringkat ini.
                                  </td>
                                </tr>,
                              ]
                            : award.winners.map((w) => (
                                <tr key={`${award.ruleId}-${w.participantId}`}>
                                  <td className="whitespace-nowrap border border-slate-300 px-2.5 py-1.5 font-semibold">
                                    {w.titleLabel}
                                    {w.isTied ? (
                                      <span className="ml-1 text-[10px] font-normal italic text-amber-700">
                                        (Seri)
                                      </span>
                                    ) : null}
                                  </td>
                                  <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-xs">
                                    {w.participantCode}
                                  </td>
                                  <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                                    {w.participantName}
                                  </td>
                                  <td className="border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600">
                                    {award.sourceLabel}
                                  </td>
                                  <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold tabular-nums">
                                    {w.score.toFixed(2)}
                                  </td>
                                </tr>
                              ))
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                <div className="overflow-x-auto">
                  {computedAwards.length > 0 ? (
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 print:mb-1 print:text-[9.5pt]">
                      Klasemen Keseluruhan
                    </h3>
                  ) : null}
                  <table className="w-full border-collapse text-sm print:text-[10pt]">
                    <thead>
                      <tr className="bg-[#F8FAFC] text-left">
                        <th className="w-14 border border-slate-300 px-2.5 py-2 text-center font-bold">
                          Rank
                        </th>
                        <th className="w-20 border border-slate-300 px-2.5 py-2 font-bold">
                          Kode
                        </th>
                        <th className="border border-slate-300 px-2.5 py-2 font-bold">
                          Nama Peserta / Tim
                        </th>
                        <th className="w-24 border border-slate-300 px-2.5 py-2 text-right font-bold">
                          Nilai Murni
                        </th>
                        <th className="w-24 border border-slate-300 px-2.5 py-2 text-right font-bold">
                          Pengurangan
                        </th>
                        <th className="w-24 border border-slate-300 px-2.5 py-2 text-right font-bold">
                          Nilai Akhir
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboardRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="border border-slate-300 px-3 py-6 text-center text-muted-foreground"
                          >
                            Belum ada peserta pada jenjang ini.
                          </td>
                        </tr>
                      ) : (
                        leaderboardRows.map((row) => (
                          <tr key={row.participantId}>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-center font-bold tabular-nums">
                              {row.finalScore !== null ? row.rank : "—"}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 font-mono text-xs">
                              {row.participantCode}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                              {row.participantName}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                              {row.averageScore !== null
                                ? row.averageScore.toFixed(2)
                                : "—"}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums text-[#D6000D]">
                              {row.totalDeduction > 0
                                ? `−${row.totalDeduction}`
                                : "—"}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-right font-bold tabular-nums">
                              {row.finalScore !== null
                                ? row.finalScore.toFixed(2)
                                : "—"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {penaltyLogs.length > 0 ? (
                  <div className="break-inside-avoid">
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 print:mb-1 print:text-[9.5pt]">
                      Rincian Pengurangan Nilai
                    </h3>
                    <table className="w-full border-collapse text-xs print:text-[9pt]">
                      <thead>
                        <tr className="bg-[#F8FAFC] text-left">
                          <th className="border border-slate-300 px-2 py-1 font-bold">
                            Tim / Peserta
                          </th>
                          <th className="border border-slate-300 px-2 py-1 font-bold">
                            Pelanggaran
                          </th>
                          <th className="w-12 border border-slate-300 px-2 py-1 text-center font-bold">
                            Qty
                          </th>
                          <th className="border border-slate-300 px-2 py-1 font-bold">
                            Catatan
                          </th>
                          <th className="w-20 border border-slate-300 px-2 py-1 text-right font-bold">
                            Potongan
                          </th>
                          <th className="w-28 border border-slate-300 px-2 py-1 font-bold">
                            Pencatat
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {penaltyLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="border border-slate-300 px-2 py-1">
                              <span className="font-mono text-[10px]">
                                {log.participant.code}
                              </span>{" "}
                              {log.participant.name}
                            </td>
                            <td className="border border-slate-300 px-2 py-1">
                              {log.label}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-center tabular-nums">
                              {log.qty}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-slate-600">
                              {log.note ?? "—"}
                            </td>
                            <td className="border border-slate-300 px-2 py-1 text-right font-semibold tabular-nums text-[#D6000D]">
                              −{log.totalDeduction}
                            </td>
                            <td className="border border-slate-300 px-2 py-1">
                              {log.recordedBy}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            )}

            {/* Lembar Pengesahan / Tanda Tangan */}
            <section className="mt-7 break-inside-avoid space-y-4 print:mt-5 print:space-y-3">
              <p className="text-justify text-[13px] leading-relaxed print:text-[10pt] print:leading-[1.35]">
                Demikian Berita Acara ini dibuat dengan sebenar-benarnya dan
                keputusan Dewan Juri bersifat mutlak serta tidak dapat diganggu
                gugat, untuk dipergunakan sebagaimana mestinya.
              </p>

              <p className="text-right text-[13px] print:text-[10pt]">
                Ditetapkan pada tanggal {formattedDate}
              </p>

              <div className="grid grid-cols-2 gap-x-8 gap-y-5 pt-1 sm:grid-cols-3 print:gap-y-4">
                {categoryJudges.map((judge, idx) => (
                  <div key={judge.id} className="text-center text-[13px] print:text-[10pt]">
                    <p className="text-xs text-slate-700 print:text-[9.5pt]">
                      Dewan Juri {idx + 1}
                    </p>
                    {!isBracketCategory ? (
                      <p className="text-[10px] italic text-slate-500 print:text-[8.5pt]">
                        {formatJudgeCriteriaSummary(
                          judge.criteriaAssignments,
                          activeCategory.id,
                          activeSections
                        )}
                      </p>
                    ) : null}
                    <div className="h-16 print:h-14" />
                    <p className="border-t border-black pt-1 font-bold">
                      {judge.name}
                    </p>
                  </div>
                ))}

                <div className="text-center text-[13px] print:text-[10pt]">
                  <p className="text-xs text-slate-700 print:text-[9.5pt]">
                    Ketua Panitia Pelaksana
                  </p>
                  <div className="h-16 print:h-14" />
                  <p className="border-t border-black pt-1 font-bold">
                    {event.user?.name ?? user.name}
                  </p>
                </div>
              </div>
            </section>
          </article>
        </>
      )}
    </div>
  );
}
