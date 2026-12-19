import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { PrintReportButton } from "@/components/print-report-button";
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
import { canJudgeAccessCategory } from "@/core/judge-auth";
import { prisma } from "@/lib/prisma";
import { getRoundLabel } from "@/modules/bracket/generate";
import { aggregateLeaderboard } from "@/modules/leaderboard/aggregate";

export const dynamic = "force-dynamic";

export default async function EventReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const user = await requireUser(`/events/${id}/reports`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      user: { select: { name: true, organizationName: true } },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true, matches: true } },
        },
      },
      judges: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, categoryIds: true },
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

  const [participants, scores, matches] = activeCategory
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
            totalScore: true,
            createdAt: true,
          },
        }),
        prisma.match.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
        }),
      ])
    : [[], [], []];

  const isBracketCategory = matches.length > 0;
  const leaderboardRows = aggregateLeaderboard(participants, scores);
  const categoryJudges = activeCategory
    ? event.judges.filter((j) =>
        canJudgeAccessCategory(j.categoryIds, activeCategory.id)
      )
    : [];

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const totalRounds =
    matches.length > 0 ? Math.max(...matches.map((m) => m.round)) : 1;

  // Derive Juara 1, Juara 2, and Semifinalists for Bracket report
  const finalMatch = isBracketCategory
    ? matches.find((m) => m.round === totalRounds)
    : null;
  const champion =
    finalMatch?.status === "FINISHED" && finalMatch.winnerId
      ? participantMap.get(finalMatch.winnerId)
      : null;
  const runnerUpId =
    finalMatch?.status === "FINISHED" && finalMatch.winnerId
      ? finalMatch.winnerId === finalMatch.participantAId
        ? finalMatch.participantBId
        : finalMatch.participantAId
      : null;
  const runnerUp = runnerUpId ? participantMap.get(runnerUpId) : null;
  const semifinalists =
    isBracketCategory && totalRounds >= 2
      ? matches
          .filter((m) => m.round === totalRounds - 1 && m.status === "FINISHED")
          .map((m) => {
            const loserId =
              m.winnerId === m.participantAId
                ? m.participantBId
                : m.participantAId;
            return loserId ? participantMap.get(loserId) : null;
          })
          .filter((p): p is { id: string; name: string; code: string } => Boolean(p))
      : [];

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

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FileText className="size-5 text-[#2B468B]" />
            <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
              Berita Acara &amp; Export Resmi
            </h1>
            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-50 text-emerald-700">
              Gratis / Bawaan
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Unduh rekap CSV (siap buka di Excel) atau cetak Berita Acara resmi
            ukuran A4 lengkap dengan lembar tanda tangan juri.
          </p>
        </div>

        {activeCategory ? (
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

      {!activeCategory ? (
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
              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-left">
                      <th className="w-16 border border-slate-300 px-3 py-2 text-center font-bold">
                        Rank
                      </th>
                      <th className="w-24 border border-slate-300 px-3 py-2 font-bold">
                        Kode
                      </th>
                      <th className="border border-slate-300 px-3 py-2 font-bold">
                        Nama Peserta / Tim
                      </th>
                      <th className="w-28 border border-slate-300 px-3 py-2 text-center font-bold">
                        Jml Juri
                      </th>
                      <th className="w-32 border border-slate-300 px-3 py-2 text-right font-bold">
                        Total Nilai
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboardRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="border border-slate-300 px-3 py-6 text-center text-muted-foreground"
                        >
                          Belum ada peserta pada jenjang ini.
                        </td>
                      </tr>
                    ) : (
                      leaderboardRows.map((row) => (
                        <tr key={row.participantId}>
                          <td className="border border-slate-300 px-3 py-2 text-center font-bold tabular-nums">
                            {row.averageScore !== null ? row.rank : "—"}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 font-mono text-xs">
                            {row.participantCode}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 font-medium">
                            {row.participantName}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                            {row.judgeCount}
                          </td>
                          <td className="border border-slate-300 px-3 py-2 text-right font-bold tabular-nums">
                            {row.averageScore !== null
                              ? row.averageScore.toFixed(2)
                              : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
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
