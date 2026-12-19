import ExcelJS from "exceljs";
import { getRoundLabel } from "@/modules/bracket/generate";
import type { AggregatedLeaderboardRow } from "@/modules/leaderboard/aggregate";
import type { CategoryRubricConfig } from "@/modules/rubric";
import type { BracketCsvMatchRow, RubricCsvScoreRow } from "./csv";

const NAVY = "FF2B468B";
const NAVY_SOFT = "FFEEF2FA";
const ZEBRA = "FFF8FAFC";
const BORDER_COLOR = "FFCBD5E1";

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BORDER_COLOR } },
  left: { style: "thin", color: { argb: BORDER_COLOR } },
  bottom: { style: "thin", color: { argb: BORDER_COLOR } },
  right: { style: "thin", color: { argb: BORDER_COLOR } },
};

function styleTitleHeader(
  sheet: ExcelJS.Worksheet,
  columnCount: number,
  eventTitle: string,
  subtitle: string
) {
  sheet.mergeCells(1, 1, 1, columnCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = eventTitle.toUpperCase();
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  titleCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 30;

  sheet.mergeCells(2, 1, 2, columnCount);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF1E336B" } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_SOFT } };
  subCell.alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(2).height = 20;

  sheet.getRow(3).height = 10;
}

export async function buildBracketRecapExcel({
  eventTitle,
  categoryName,
  organizerName,
  matches,
  participants,
}: {
  eventTitle: string;
  categoryName: string;
  organizerName: string;
  matches: BracketCsvMatchRow[];
  participants: { id: string; name: string; code: string }[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PointKu";
  const sheet = wb.addWorksheet("Rekap Bracket");

  const columns = [
    { header: "Ronde", width: 20 },
    { header: "Laga", width: 8 },
    { header: "Tim A", width: 28 },
    { header: "Skor A", width: 10 },
    { header: "Skor B", width: 10 },
    { header: "Tim B", width: 28 },
    { header: "Pemenang", width: 28 },
    { header: "Status", width: 14 },
  ];

  styleTitleHeader(
    sheet,
    columns.length,
    `Rekap Pertandingan — ${eventTitle}`,
    `Penyelenggara: ${organizerName}  |  Jenjang: ${categoryName}  |  Format: Bagan Sistem Gugur`
  );

  // Table Header Row (row 4)
  const headerRow = sheet.getRow(4);
  headerRow.height = 24;
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E336B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = THIN_BORDER;
    sheet.getColumn(idx + 1).width = col.width;
  });

  const map = new Map(participants.map((p) => [p.id, `${p.name} (${p.code})`]));
  const totalRounds =
    matches.length > 0 ? Math.max(...matches.map((m) => m.round)) : 1;

  matches.forEach((m, rowIndex) => {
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

    const row = sheet.getRow(5 + rowIndex);
    row.height = 22;
    const values = [
      getRoundLabel(m.round, totalRounds),
      m.matchOrder,
      teamA,
      m.scoreA ?? "-",
      m.scoreB ?? "-",
      teamB,
      winner,
      isBye ? "BYE" : m.status,
    ];

    const isZebra = rowIndex % 2 === 1;
    values.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = val;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: cIdx === 6 && val !== "-",
      };
      cell.border = THIN_BORDER;
      if (isZebra) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
      cell.alignment = {
        vertical: "middle",
        horizontal:
          cIdx === 1 || cIdx === 3 || cIdx === 4 || cIdx === 7
            ? "center"
            : "left",
      };
    });
  });

  sheet.views = [{ state: "frozen", ySplit: 4 }];
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function buildRubricRecapExcel({
  eventTitle,
  categoryName,
  organizerName,
  leaderboardRows,
  rubricConfig,
  rawScores,
}: {
  eventTitle: string;
  categoryName: string;
  organizerName: string;
  leaderboardRows: AggregatedLeaderboardRow[];
  rubricConfig: CategoryRubricConfig;
  rawScores: RubricCsvScoreRow[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PointKu";

  // Sheet 1: Rekap Peringkat Resmi
  const summary = wb.addWorksheet("Peringkat Resmi");
  const summaryCols = [
    { header: "Peringkat", width: 12 },
    { header: "Kode", width: 14 },
    { header: "Nama Peserta / Tim", width: 32 },
    { header: "Jumlah Juri", width: 13 },
    { header: "Rincian Nilai Juri", width: 42 },
    { header: "Rata-rata Akhir", width: 16 },
  ];

  styleTitleHeader(
    summary,
    summaryCols.length,
    `Rekap Hasil Penilaian — ${eventTitle}`,
    `Penyelenggara: ${organizerName}  |  Jenjang: ${categoryName}`
  );

  const sHeader = summary.getRow(4);
  sHeader.height = 24;
  summaryCols.forEach((col, idx) => {
    const cell = sHeader.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E336B" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = THIN_BORDER;
    summary.getColumn(idx + 1).width = col.width;
  });

  leaderboardRows.forEach((entry, idx) => {
    const row = summary.getRow(5 + idx);
    row.height = 22;
    const values = [
      entry.averageScore !== null ? entry.rank : "-",
      entry.participantCode,
      entry.participantName,
      entry.judgeCount,
      entry.judgeScores.length > 0
        ? entry.judgeScores.map((j) => `${j.judgeName}: ${j.totalScore.toFixed(2)}`).join(" | ")
        : "Belum ada nilai",
      entry.averageScore !== null ? Number(entry.averageScore.toFixed(2)) : "-",
    ];
    const isZebra = idx % 2 === 1;
    values.forEach((val, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = val;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: cIdx === 0 || cIdx === 5,
      };
      cell.border = THIN_BORDER;
      if (isZebra) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
      cell.alignment = {
        vertical: "middle",
        horizontal:
          cIdx === 0 || cIdx === 1 || cIdx === 3
            ? "center"
            : cIdx === 5
              ? "right"
              : "left",
        wrapText: cIdx === 4,
      };
    });
  });
  summary.views = [{ state: "frozen", ySplit: 4 }];

  // Sheet 2: Rincian Nilai per Juri & Sub-Kriteria
  const detail = wb.addWorksheet("Rincian per Juri");
  const flatItems = rubricConfig.sections.flatMap((sec) =>
    sec.items.map((item) => ({
      label: `${sec.title} - ${item.label}`,
      id: item.id,
    }))
  );

  const detailCols = [
    { header: "Kode", width: 12 },
    { header: "Nama Peserta", width: 26 },
    { header: "Nama Juri", width: 22 },
    ...flatItems.map((it) => ({
      header: it.label,
      width: Math.max(16, Math.min(28, it.label.length + 4)),
    })),
    { header: "Total Juri", width: 14 },
  ];

  styleTitleHeader(
    detail,
    detailCols.length,
    `Rincian Skor per Juri — ${eventTitle}`,
    `Jenjang: ${categoryName}`
  );

  const dHeader = detail.getRow(4);
  dHeader.height = 30;
  detailCols.forEach((col, idx) => {
    const cell = dHeader.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E336B" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = THIN_BORDER;
    detail.getColumn(idx + 1).width = col.width;
  });

  const scoreDetailMap = new Map<string, Map<string, Record<string, number>>>();
  for (const r of rawScores) {
    const rawData =
      r.scoreData && typeof r.scoreData === "object"
        ? (r.scoreData as Record<string, unknown>)
        : {};
    const inner =
      rawData.scores && typeof rawData.scores === "object"
        ? (rawData.scores as Record<string, unknown>)
        : {};
    const parsed: Record<string, number> = {};
    for (const [k, v] of Object.entries(inner)) {
      const n = Number(v);
      if (Number.isFinite(n)) parsed[k] = n;
    }
    let jm = scoreDetailMap.get(r.participantId);
    if (!jm) {
      jm = new Map();
      scoreDetailMap.set(r.participantId, jm);
    }
    jm.set(r.judgeName.trim().toLowerCase(), parsed);
  }

  let rCursor = 5;
  for (const entry of leaderboardRows) {
    const jm = scoreDetailMap.get(entry.participantId);
    for (const js of entry.judgeScores) {
      const row = detail.getRow(rCursor);
      row.height = 20;
      const itemScores = jm?.get(js.judgeName.trim().toLowerCase()) ?? {};
      const values = [
        entry.participantCode,
        entry.participantName,
        js.judgeName,
        ...flatItems.map((it) =>
          itemScores[it.id] !== undefined ? itemScores[it.id] : "-"
        ),
        Number(js.totalScore.toFixed(2)),
      ];
      const isZebra = (rCursor - 5) % 2 === 1;
      values.forEach((val, cIdx) => {
        const cell = row.getCell(cIdx + 1);
        cell.value = val;
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: cIdx === values.length - 1,
        };
        cell.border = THIN_BORDER;
        if (isZebra) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
        }
        cell.alignment = {
          vertical: "middle",
          horizontal: cIdx === 1 || cIdx === 2 ? "left" : "center",
        };
      });
      rCursor += 1;
    }
  }
  detail.views = [{ state: "frozen", ySplit: 4 }];

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
