"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  MinusCircle,
  Radio,
  RefreshCw,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface LiveRecapSectionHeader {
  id: string;
  title: string;
  judgeAggregation?: "SUM" | "AVG";
  items: {
    id: string;
    label: string;
    weight: number;
  }[];
}

export interface LiveRecapJudgeDetail {
  judgeName: string;
  scores: Record<string, number>;
  notes: string;
  totalScore: number;
}

export interface LiveRecapPenaltyDetail {
  id: string;
  label: string;
  qty: number;
  totalDeduction: number;
  note: string | null;
  recordedBy: string;
}

export interface LiveRecapParticipantRow {
  rank: number | null;
  participantId: string;
  code: string;
  name: string;
  sectionSums: Record<string, { sum: number; judgeCount: number } | null>;
  rawScore: number | null;
  totalPenalty: number;
  finalScore: number | null;
  judgeCount: number;
  predictedAwards: { titleLabel: string; isTied: boolean }[];
  judgeDetails: LiveRecapJudgeDetail[];
  penalties: LiveRecapPenaltyDetail[];
}

export interface LiveRecapAwardCard {
  ruleId: string;
  name: string;
  sourceLabel: string;
  rankRangeLabel: string;
  winners: {
    rank: number;
    titleLabel: string;
    participantId: string;
    participantCode: string;
    participantName: string;
    score: number;
    isTied: boolean;
  }[];
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function PanitiaLiveRecap({
  categoryName,
  weightMode,
  isBracketCategory,
  sections,
  rows,
  awards,
  totalUniqueJudges,
  bracketSummary,
}: {
  categoryName: string;
  weightMode: "MULTIPLIER" | "PERCENTAGE";
  isBracketCategory: boolean;
  sections: LiveRecapSectionHeader[];
  rows: LiveRecapParticipantRow[];
  awards: LiveRecapAwardCard[];
  totalUniqueJudges: number;
  bracketSummary?: {
    totalMatches: number;
    finishedMatches: number;
    champion: { code: string; name: string } | null;
    runnerUp: { code: string; name: string } | null;
    semifinalists: { code: string; name: string }[];
  } | null;
}) {
  const router = useRouter();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>(() =>
    formatClock(new Date())
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!autoRefresh) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      router.refresh();
      setLastUpdated(formatClock(new Date()));
    }, 10000);

    return () => window.clearInterval(timer);
  }, [autoRefresh, router]);

  function handleManualRefresh() {
    setIsRefreshing(true);
    router.refresh();
    setLastUpdated(formatClock(new Date()));
    window.setTimeout(() => setIsRefreshing(false), 500);
  }

  const scoredCount = rows.filter((r) => r.judgeCount > 0).length;
  const totalPenaltyEntries = rows.reduce(
    (sum, r) => sum + r.penalties.length,
    0
  );
  const progressPct =
    rows.length > 0 ? Math.round((scoredCount / rows.length) * 100) : 0;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
    );
  }, [rows, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Live Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <span
            className={
              autoRefresh
                ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200"
                : "inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"
            }
          >
            <Radio
              className={
                autoRefresh ? "size-3.5 animate-pulse text-emerald-600" : "size-3.5"
              }
            />
            {autoRefresh ? "Live Auto-Refresh: ON (10 dtk)" : "Live Auto-Refresh: OFF"}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            Terakhir diperbarui: <strong>{lastUpdated}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => setAutoRefresh((v) => !v)}
          >
            {autoRefresh ? "Matikan Auto-Refresh" : "Aktifkan Auto-Refresh"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={handleManualRefresh}
          >
            <RefreshCw
              className={isRefreshing ? "size-3.5 animate-spin" : "size-3.5"}
            />
            Segarkan
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-white">
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">
              Total Peserta ({categoryName})
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B2F36]">
              {rows.length}
            </p>
          </CardContent>
        </Card>

        {!isBracketCategory ? (
          <>
            <Card className="bg-white">
              <CardContent className="space-y-2 pt-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">
                    Sudah Dinilai
                  </p>
                  <span className="text-xs font-semibold tabular-nums text-[#2B468B]">
                    {progressPct}%
                  </span>
                </div>
                <p className="text-2xl font-bold tabular-nums text-[#2B468B]">
                  {scoredCount}
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    / {rows.length}
                  </span>
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[#2B468B] transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">
                  Juri Aktif Menilai
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B2F36]">
                  {totalUniqueJudges}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white">
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-[#D6000D]">
                  Total Catatan Penalti
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#D6000D]">
                  {totalPenaltyEntries}
                </p>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card className="bg-white sm:col-span-3">
            <CardContent className="pt-5">
              <p className="text-xs font-medium text-muted-foreground">
                Progres Pertandingan Bracket
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B468B]">
                {bracketSummary?.finishedMatches ?? 0}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / {bracketSummary?.totalMatches ?? 0} laga selesai
                </span>
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Bracket Podium Prediction */}
      {isBracketCategory && bracketSummary ? (
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="size-4 text-amber-500" />
              Prediksi / Status Podium Bracket — {categoryName}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="text-xs font-semibold text-amber-800">Juara 1</p>
              <p className="mt-1 text-base font-bold text-[#2B2F36]">
                {bracketSummary.champion
                  ? `${bracketSummary.champion.name}`
                  : "Menunggu hasil Final"}
              </p>
              {bracketSummary.champion ? (
                <p className="font-mono text-xs text-muted-foreground">
                  {bracketSummary.champion.code}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl border bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-slate-600">Juara 2</p>
              <p className="mt-1 text-base font-bold text-[#2B2F36]">
                {bracketSummary.runnerUp
                  ? `${bracketSummary.runnerUp.name}`
                  : "Menunggu hasil Final"}
              </p>
              {bracketSummary.runnerUp ? (
                <p className="font-mono text-xs text-muted-foreground">
                  {bracketSummary.runnerUp.code}
                </p>
              ) : null}
            </div>
            <div className="rounded-xl border bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-slate-600">
                Juara 3 Bersama / Semifinalis
              </p>
              {bracketSummary.semifinalists.length > 0 ? (
                <ul className="mt-1 space-y-0.5 text-sm font-semibold text-[#2B2F36]">
                  {bracketSummary.semifinalists.map((s) => (
                    <li key={s.code}>
                      {s.name}{" "}
                      <span className="font-mono text-xs font-normal text-muted-foreground">
                        ({s.code})
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                  Menunggu hasil Semifinal
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Predicted Award Winners per Field / Rule */}
      {!isBracketCategory && awards.length > 0 ? (
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="size-4 text-amber-500" />
              Prediksi Juara per Bidang — {categoryName}
            </CardTitle>
            <CardDescription>
              Dihitung otomatis dari nilai juri yang sudah masuk (nilai per
              kriteria dijumlahkan antar juri).
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {awards.map((award) => (
              <div
                key={award.ruleId}
                className="overflow-hidden rounded-xl border bg-[#F8FAFC]"
              >
                <div className="flex items-center justify-between gap-2 border-b bg-white px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#2B468B]">
                      {award.name}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {award.sourceLabel}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    {award.rankRangeLabel}
                  </Badge>
                </div>

                {award.winners.length === 0 ? (
                  <p className="px-3.5 py-4 text-xs text-muted-foreground">
                    Belum ada nilai yang masuk untuk bidang ini.
                  </p>
                ) : (
                  <div className="divide-y">
                    {award.winners.map((w) => (
                      <div
                        key={`${award.ruleId}-${w.participantId}-${w.rank}`}
                        className="flex items-center justify-between gap-2 px-3.5 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-[#2B468B]">
                              {w.titleLabel}
                            </p>
                            {w.isTied ? (
                              <Badge
                                variant="outline"
                                className="border-amber-300 bg-amber-50 px-1 py-0 text-[9px] text-amber-700"
                              >
                                Seri
                              </Badge>
                            ) : null}
                          </div>
                          <p className="truncate text-xs text-[#2B2F36]">
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {w.participantCode}
                            </span>{" "}
                            {w.participantName}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#2B2F36]">
                          {w.score.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Full Live Score Matrix Table (Panitia Only) */}
      {!isBracketCategory ? (
        <Card className="bg-white">
          <CardHeader className="space-y-3 pb-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="size-4 text-[#2B468B]" />
                  Tabel Monitor Nilai &amp; Sum per Kriteria
                </CardTitle>
                <CardDescription>
                  Klik baris peserta untuk membuka rincian nilai per juri,
                  catatan evaluasi, dan log penalti.
                </CardDescription>
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari kode atau nama sekolah..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {filteredRows.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                <Users className="mx-auto mb-2 size-6 opacity-50" />
                Tidak ada peserta untuk ditampilkan.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F8FAFC]">
                      <TableHead className="w-[60px] text-center">Rank</TableHead>
                      <TableHead className="w-[90px]">No. Urut</TableHead>
                      <TableHead className="min-w-[170px]">
                        Nama Peserta / Sekolah
                      </TableHead>
                      {sections.map((sec) => (
                        <TableHead
                          key={sec.id}
                          className="min-w-[105px] text-right"
                        >
                          <div className="leading-tight">
                            <p className="text-[11px] font-bold text-[#2B468B]">
                              {sec.title}
                            </p>
                            <p className="text-[10px] font-normal text-muted-foreground">
                              {sec.judgeAggregation === "AVG"
                                ? "Rata-rata juri"
                                : "Sum juri"}
                            </p>
                          </div>
                        </TableHead>
                      ))}
                      <TableHead className="text-right">Mentah</TableHead>
                      <TableHead className="text-right text-[#D6000D]">
                        Penalti
                      </TableHead>
                      <TableHead className="text-right font-bold text-[#2B468B]">
                        Akhir
                      </TableHead>
                      <TableHead className="min-w-[180px]">
                        Prediksi Gelar
                      </TableHead>
                      <TableHead className="w-[44px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.map((row) => {
                      const isExpanded = expandedId === row.participantId;
                      const colSpan = sections.length + 8;

                      return (
                        <Fragment key={row.participantId}>
                          <TableRow
                            className="cursor-pointer transition-colors hover:bg-[#EEF2FA]/40"
                            onClick={() =>
                              setExpandedId(
                                isExpanded ? null : row.participantId
                              )
                            }
                          >
                            <TableCell className="text-center font-mono text-sm font-bold tabular-nums">
                              {row.rank !== null ? `#${row.rank}` : "—"}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-semibold">
                              {row.code}
                            </TableCell>
                            <TableCell>
                              <p className="font-semibold text-[#2B2F36]">
                                {row.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {row.judgeCount > 0
                                  ? `${row.judgeCount} juri masuk`
                                  : "Belum dinilai"}
                              </p>
                            </TableCell>

                            {sections.map((sec) => {
                              const cell = row.sectionSums[sec.id];
                              return (
                                <TableCell
                                  key={`${row.participantId}-${sec.id}`}
                                  className="text-right font-mono tabular-nums"
                                >
                                  {cell ? (
                                    <div>
                                      <p className="text-sm font-semibold text-[#2B2F36]">
                                        {cell.sum.toFixed(2)}
                                      </p>
                                      <p className="text-[10px] text-muted-foreground">
                                        {cell.judgeCount} juri
                                      </p>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">
                                      —
                                    </span>
                                  )}
                                </TableCell>
                              );
                            })}

                            <TableCell className="text-right font-mono text-sm tabular-nums">
                              {row.rawScore !== null
                                ? row.rawScore.toFixed(2)
                                : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm tabular-nums text-[#D6000D]">
                              {row.totalPenalty > 0
                                ? `−${row.totalPenalty.toFixed(2)}`
                                : "0"}
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm font-extrabold tabular-nums text-[#2B468B]">
                              {row.finalScore !== null
                                ? row.finalScore.toFixed(2)
                                : "—"}
                            </TableCell>
                            <TableCell>
                              {row.predictedAwards.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {row.predictedAwards.map((aw) => (
                                    <Badge
                                      key={aw.titleLabel}
                                      variant="outline"
                                      className="border-amber-300 bg-amber-50 text-[10px] font-semibold text-amber-800"
                                    >
                                      {aw.titleLabel}
                                      {aw.isTied ? " (Seri)" : ""}
                                    </Badge>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {isExpanded ? (
                                <ChevronUp className="size-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="size-4 text-muted-foreground" />
                              )}
                            </TableCell>
                          </TableRow>

                          {/* Expandable Breakdown Row */}
                          {isExpanded ? (
                            <TableRow className="bg-[#F8FAFC]/80 hover:bg-[#F8FAFC]/80">
                              <TableCell colSpan={colSpan} className="p-4">
                                <div className="grid gap-4 lg:grid-cols-2">
                                  {/* Breakdown per Judge & Sub-Criterion */}
                                  <div className="space-y-2">
                                    <p className="text-xs font-bold uppercase tracking-wider text-[#2B468B]">
                                      Rincian Nilai per Juri ({row.name})
                                    </p>
                                    {row.judgeDetails.length === 0 ? (
                                      <p className="rounded-lg border border-dashed bg-white p-4 text-xs text-muted-foreground">
                                        Belum ada nilai juri yang masuk.
                                      </p>
                                    ) : (
                                      <div className="space-y-3">
                                        {sections.map((sec) => {
                                          // Only display judges who actually scored at least 1 item in this section
                                          const secJudges =
                                            row.judgeDetails.filter((j) =>
                                              sec.items.some(
                                                (item) =>
                                                  j.scores[item.id] !==
                                                    undefined &&
                                                  Number.isFinite(
                                                    j.scores[item.id]
                                                  )
                                              )
                                            );
                                          if (secJudges.length === 0) {
                                            return null;
                                          }

                                          return (
                                            <div
                                              key={`exp-${row.participantId}-${sec.id}`}
                                              className="overflow-hidden rounded-lg border bg-white"
                                            >
                                              <div className="border-b bg-[#EEF2FA]/60 px-3 py-1.5">
                                                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2B468B]">
                                                  {sec.title}
                                                </p>
                                              </div>
                                              <div className="overflow-x-auto">
                                                <Table>
                                                  <TableHeader>
                                                    <TableRow className="bg-[#F8FAFC]">
                                                      <TableHead className="text-xs">
                                                        Sub-Kriteria
                                                      </TableHead>
                                                      {secJudges.map((j) => (
                                                        <TableHead
                                                          key={j.judgeName}
                                                          className="text-right text-xs"
                                                        >
                                                          {j.judgeName}
                                                        </TableHead>
                                                      ))}
                                                      <TableHead className="text-right text-xs font-bold">
                                                        {sec.judgeAggregation ===
                                                        "AVG"
                                                          ? "Rata-rata"
                                                          : "Sum"}
                                                      </TableHead>
                                                    </TableRow>
                                                  </TableHeader>
                                                  <TableBody>
                                                    {sec.items.map((item) => {
                                                      const vals = secJudges
                                                        .map(
                                                          (j) =>
                                                            j.scores[item.id]
                                                        )
                                                        .filter(
                                                          (v): v is number =>
                                                            v !== undefined &&
                                                            Number.isFinite(v)
                                                        );
                                                      const sumVal =
                                                        vals.length > 0
                                                          ? sec.judgeAggregation ===
                                                            "AVG"
                                                            ? vals.reduce(
                                                                (a, b) => a + b,
                                                                0
                                                              ) / vals.length
                                                            : vals.reduce(
                                                                (a, b) => a + b,
                                                                0
                                                              )
                                                          : null;
                                                      return (
                                                        <TableRow key={item.id}>
                                                          <TableCell className="text-xs">
                                                            {item.label}{" "}
                                                            <span className="text-[10px] text-muted-foreground">
                                                              (
                                                              {weightMode ===
                                                              "PERCENTAGE"
                                                                ? `${item.weight}%`
                                                                : `×${item.weight}`}
                                                              )
                                                            </span>
                                                          </TableCell>
                                                          {secJudges.map(
                                                            (j) => (
                                                              <TableCell
                                                                key={`${item.id}-${j.judgeName}`}
                                                                className="text-right font-mono text-xs tabular-nums"
                                                              >
                                                                {j.scores[
                                                                  item.id
                                                                ] ?? "—"}
                                                              </TableCell>
                                                            )
                                                          )}
                                                          <TableCell className="text-right font-mono text-xs font-bold tabular-nums text-[#2B468B]">
                                                            {sumVal !== null
                                                              ? sumVal.toFixed(
                                                                  2
                                                                )
                                                              : "—"}
                                                          </TableCell>
                                                        </TableRow>
                                                      );
                                                    })}
                                                  </TableBody>
                                                </Table>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                    {row.judgeDetails.some((j) => j.notes) ? (
                                      <div className="space-y-1.5 pt-1">
                                        <p className="text-[11px] font-semibold text-muted-foreground">
                                          Catatan Juri
                                        </p>
                                        {row.judgeDetails
                                          .filter((j) => j.notes)
                                          .map((j) => (
                                            <div
                                              key={`n-${j.judgeName}`}
                                              className="rounded-md border bg-white px-2.5 py-1.5 text-xs"
                                            >
                                              <strong className="text-[#2B468B]">
                                                {j.judgeName}:
                                              </strong>{" "}
                                              {j.notes}
                                            </div>
                                          ))}
                                      </div>
                                    ) : null}
                                  </div>

                                  {/* Penalty Logs */}
                                  <div className="space-y-2">
                                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D6000D]">
                                      <MinusCircle className="size-3.5" />
                                      Log Penalti ({row.penalties.length})
                                    </p>
                                    {row.penalties.length === 0 ? (
                                      <p className="rounded-lg border border-dashed border-emerald-200 bg-emerald-50/40 p-4 text-xs text-emerald-700">
                                        Bersih — tidak ada penalti tercatat.
                                      </p>
                                    ) : (
                                      <div className="space-y-1.5">
                                        {row.penalties.map((log) => (
                                          <div
                                            key={log.id}
                                            className="flex items-start justify-between gap-2 rounded-lg border border-red-100 bg-white p-2.5 text-xs"
                                          >
                                            <div>
                                              <p className="font-semibold text-[#2B2F36]">
                                                {log.label} (×{log.qty})
                                              </p>
                                              {log.note ? (
                                                <p className="italic text-muted-foreground">
                                                  “{log.note}”
                                                </p>
                                              ) : null}
                                              <p className="text-[10px] text-muted-foreground">
                                                Petugas: {log.recordedBy}
                                              </p>
                                            </div>
                                            <Badge className="bg-[#D6000D] text-[10px] text-white tabular-nums hover:bg-[#D6000D]">
                                              −{log.totalDeduction.toFixed(2)}
                                            </Badge>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
