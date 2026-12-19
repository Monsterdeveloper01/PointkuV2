import type { AggregatedLeaderboardRow } from "@/modules/leaderboard/aggregate";
import type { ComputedAwardResult } from "@/modules/leaderboard/awards";
import { getRoundLabel } from "@/modules/bracket/generate";
import type { CategoryRubricConfig } from "@/modules/rubric";
import { applyPenaltyToScore } from "@/modules/rubric/penalty";

const UTF8_BOM = "\uFEFF";

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows: (string | number | null | undefined)[][]): string {
  return (
    UTF8_BOM +
    rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(",")).join("\r\n")
  );
}

export interface RubricCsvScoreRow {
  participantId: string;
  judgeName: string;
  scoreData: unknown;
  totalScore: number | string | { toString(): string };
}

export interface RubricCsvPenaltyRow {
  participantId: string;
  label: string;
  qty: number;
  totalDeduction: number;
  note: string | null;
}

export function buildRubricRecapCsv({
  leaderboardRows,
  rubricConfig,
  rawScores,
  penaltyLogs = [],
  computedAwards = [],
}: {
  leaderboardRows: AggregatedLeaderboardRow[];
  rubricConfig: CategoryRubricConfig;
  rawScores: RubricCsvScoreRow[];
  penaltyLogs?: RubricCsvPenaltyRow[];
  computedAwards?: ComputedAwardResult[];
}): string {
  const flatItems = rubricConfig.sections.flatMap((sec) =>
    sec.items.map((item) => ({
      sectionTitle: sec.title,
      itemId: item.id,
      itemLabel: item.label,
    }))
  );

  // Build lookup: participantId -> judgeName -> scores map
  const scoreDetailMap = new Map<string, Map<string, Record<string, number>>>();
  for (const row of rawScores) {
    const rawData =
      row.scoreData && typeof row.scoreData === "object"
        ? (row.scoreData as Record<string, unknown>)
        : {};
    const inner =
      rawData.scores && typeof rawData.scores === "object"
        ? (rawData.scores as Record<string, unknown>)
        : {};
    const parsed: Record<string, number> = {};
    for (const [k, v] of Object.entries(inner)) {
      const num = Number(v);
      if (Number.isFinite(num)) parsed[k] = num;
    }

    let judgeMap = scoreDetailMap.get(row.participantId);
    if (!judgeMap) {
      judgeMap = new Map();
      scoreDetailMap.set(row.participantId, judgeMap);
    }
    judgeMap.set(row.judgeName.trim().toLowerCase(), parsed);
  }

  // Build penalty summary lookup per participant
  const penaltyMap = new Map<string, { total: number; details: string[] }>();
  for (const log of penaltyLogs) {
    const entry = penaltyMap.get(log.participantId) ?? { total: 0, details: [] };
    entry.total += Number(log.totalDeduction) || 0;
    const detail = `${log.label} (x${log.qty}: -${log.totalDeduction})${log.note ? ` [${log.note}]` : ""}`;
    entry.details.push(detail);
    penaltyMap.set(log.participantId, entry);
  }

  const rankedRows = leaderboardRows
    .map((entry) => {
      const pen = penaltyMap.get(entry.participantId);
      const totalDeduction = Math.round((pen?.total ?? 0) * 100) / 100;
      const finalScore =
        entry.averageScore !== null
          ? applyPenaltyToScore(entry.averageScore, totalDeduction)
          : null;
      return {
        entry,
        totalDeduction,
        finalScore,
        penaltyDetails: pen ? pen.details.join("; ") : "-",
      };
    })
    .sort((a, b) => {
      if (a.finalScore === null && b.finalScore === null) {
        return a.entry.participantCode.localeCompare(b.entry.participantCode);
      }
      if (a.finalScore === null) return 1;
      if (b.finalScore === null) return -1;
      if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
      return a.entry.participantCode.localeCompare(b.entry.participantCode);
    });

  const header: string[] = [
    "Peringkat",
    "Kode",
    "Nama Peserta",
    "Nama Juri",
    ...flatItems.map((it) => `${it.sectionTitle} - ${it.itemLabel}`),
    "Total Skor Juri",
    "Nilai Murni",
    "Total Pengurangan",
    "Rincian Pengurangan",
    "Nilai Akhir",
    "Daftar Semua Juri",
  ];

  const rows: (string | number | null | undefined)[][] = [header];

  let currentRank = 0;
  for (let idx = 0; idx < rankedRows.length; idx++) {
    const { entry, totalDeduction, finalScore, penaltyDetails } = rankedRows[idx];
    const allJudgesText = entry.judgeScores.map((j) => j.judgeName).join("; ");
    if (finalScore !== null) {
      if (idx === 0 || rankedRows[idx - 1].finalScore !== finalScore) {
        currentRank = idx + 1;
      }
    }
    const rankLabel = finalScore !== null ? currentRank : "-";
    const pureLabel =
      entry.averageScore !== null ? entry.averageScore.toFixed(2) : "-";
    const penaltyLabel = totalDeduction > 0 ? `-${totalDeduction}` : "0";
    const finalLabel = finalScore !== null ? finalScore.toFixed(2) : "-";

    if (entry.judgeScores.length === 0) {
      rows.push([
        rankLabel,
        entry.participantCode,
        entry.participantName,
        "-",
        ...flatItems.map(() => ""),
        "-",
        pureLabel,
        penaltyLabel,
        penaltyDetails,
        finalLabel,
        "-",
      ]);
      continue;
    }

    const judgeMap = scoreDetailMap.get(entry.participantId);
    for (const js of entry.judgeScores) {
      const itemScores = judgeMap?.get(js.judgeName.trim().toLowerCase()) ?? {};
      rows.push([
        rankLabel,
        entry.participantCode,
        entry.participantName,
        js.judgeName,
        ...flatItems.map((it) =>
          itemScores[it.itemId] !== undefined ? itemScores[it.itemId] : ""
        ),
        js.totalScore.toFixed(2),
        pureLabel,
        penaltyLabel,
        penaltyDetails,
        finalLabel,
        allJudgesText,
      ]);
    }
  }

  if (computedAwards.length > 0) {
    rows.push([]);
    rows.push(["RINGKASAN PENETAPAN JUARA & GELAR"]);
    rows.push(["Kategori Juara", "Gelar", "Kode", "Nama Peserta", "Sumber Nilai", "Skor", "Status"]);
    for (const award of computedAwards) {
      if (award.winners.length === 0) {
        rows.push([award.name, "-", "-", "Belum ada pemenang", award.sourceLabel, "-", "-"]);
        continue;
      }
      for (const w of award.winners) {
        rows.push([
          award.name,
          w.titleLabel,
          w.participantCode,
          w.participantName,
          award.sourceLabel,
          w.score.toFixed(2),
          w.isTied ? "Seri" : "-",
        ]);
      }
    }
  }

  return toCsv(rows);
}

export interface BracketCsvMatchRow {
  round: number;
  matchOrder: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  status: string;
}

export function buildBracketRecapCsv({
  matches,
  participants,
}: {
  matches: BracketCsvMatchRow[];
  participants: { id: string; name: string; code: string }[];
}): string {
  const map = new Map(participants.map((p) => [p.id, `${p.name} (${p.code})`]));
  const totalRounds =
    matches.length > 0 ? Math.max(...matches.map((m) => m.round)) : 1;

  const header = [
    "Ronde",
    "Laga",
    "Tim A",
    "Skor A",
    "Skor B",
    "Tim B",
    "Pemenang",
    "Status",
  ];

  const rows: (string | number | null | undefined)[][] = [header];

  for (const m of matches) {
    const isBye =
      m.round === 1 &&
      m.status === "FINISHED" &&
      ((m.participantAId && !m.participantBId) ||
        (!m.participantAId && m.participantBId));

    const teamA = m.participantAId
      ? (map.get(m.participantAId) ?? "-")
      : isBye
        ? "BYE"
        : "TBD";
    const teamB = m.participantBId
      ? (map.get(m.participantBId) ?? "-")
      : isBye
        ? "BYE"
        : "TBD";
    const winner = m.winnerId ? (map.get(m.winnerId) ?? "-") : "-";

    rows.push([
      getRoundLabel(m.round, totalRounds),
      m.matchOrder,
      teamA,
      m.scoreA ?? "",
      m.scoreB ?? "",
      teamB,
      winner,
      isBye ? "BYE" : m.status,
    ]);
  }

  return toCsv(rows);
}
