export interface PenaltyValidationResult<T> {
  ok: true;
  data: T;
}

export interface PenaltyValidationError {
  ok: false;
  error: string;
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculatePenaltyDeduction(
  pointsPerUnit: number,
  qty: number
): number {
  if (!Number.isFinite(pointsPerUnit) || !Number.isFinite(qty)) return 0;
  return roundToTwo(Math.max(0, pointsPerUnit) * Math.max(0, Math.floor(qty)));
}

export function applyPenaltyToScore(
  rubricScore: number,
  totalDeduction: number
): number {
  const cleanScore = Number.isFinite(rubricScore) ? rubricScore : 0;
  const cleanDeduction = Number.isFinite(totalDeduction)
    ? Math.max(0, totalDeduction)
    : 0;
  return roundToTwo(Math.max(0, cleanScore - cleanDeduction));
}

export function validatePenaltyRuleInput(input: {
  name: string;
  pointsPerUnit: unknown;
  unitLabel?: string;
}):
  | PenaltyValidationResult<{
      name: string;
      pointsPerUnit: number;
      unitLabel: string;
    }>
  | PenaltyValidationError {
  const name = input.name.trim();
  const points = Number(input.pointsPerUnit);
  const unitLabel = (input.unitLabel ?? "").trim() || "kejadian";

  if (name.length < 2 || name.length > 100) {
    return {
      ok: false,
      error: "Nama pelanggaran harus 2–100 karakter.",
    };
  }
  if (!Number.isFinite(points) || points <= 0 || points > 10000) {
    return {
      ok: false,
      error: "Poin potongan harus berupa angka positif (0,01–10.000).",
    };
  }
  if (unitLabel.length > 32) {
    return {
      ok: false,
      error: "Label satuan maksimal 32 karakter.",
    };
  }

  return {
    ok: true,
    data: {
      name,
      pointsPerUnit: roundToTwo(points),
      unitLabel,
    },
  };
}

export function validatePenaltyLogInput(input: {
  isManual: boolean;
  label: string;
  pointsPerUnit: unknown;
  qty: unknown;
  note?: string;
}):
  | PenaltyValidationResult<{
      label: string;
      pointsPerUnit: number;
      qty: number;
      totalDeduction: number;
      note: string | null;
    }>
  | PenaltyValidationError {
  const label = input.label.trim();
  const points = Number(input.pointsPerUnit);
  const qty = Number(input.qty);
  const note = (input.note ?? "").trim();

  if (label.length < 2 || label.length > 120) {
    return {
      ok: false,
      error: "Nama/jenis pelanggaran harus 2–120 karakter.",
    };
  }
  if (!Number.isFinite(points) || points <= 0 || points > 10000) {
    return {
      ok: false,
      error: "Poin potongan harus angka positif (0,01–10.000).",
    };
  }
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
    return {
      ok: false,
      error: "Jumlah kejadian harus bilangan bulat 1–999.",
    };
  }
  if (input.isManual && note.length < 3) {
    return {
      ok: false,
      error: "Catatan/alasan wajib diisi untuk penalti manual (min. 3 karakter).",
    };
  }
  if (note.length > 400) {
    return {
      ok: false,
      error: "Catatan maksimal 400 karakter.",
    };
  }

  const cleanPoints = roundToTwo(points);
  const totalDeduction = calculatePenaltyDeduction(cleanPoints, qty);

  return {
    ok: true,
    data: {
      label,
      pointsPerUnit: cleanPoints,
      qty,
      totalDeduction,
      note: note || null,
    },
  };
}

export interface PenaltySummaryEntry {
  totalDeduction: number;
  items: {
    id: string;
    label: string;
    pointsPerUnit: number;
    qty: number;
    totalDeduction: number;
    note: string | null;
    recordedBy: string;
    createdAt: Date | string;
  }[];
}

export function groupPenaltiesByParticipant(
  logs: {
    id: string;
    participantId: string;
    label: string;
    pointsPerUnit: number;
    qty: number;
    totalDeduction: number;
    note: string | null;
    recordedBy: string;
    createdAt: Date | string;
  }[]
): Map<string, PenaltySummaryEntry> {
  const map = new Map<string, PenaltySummaryEntry>();
  for (const log of logs) {
    const existing = map.get(log.participantId) ?? {
      totalDeduction: 0,
      items: [],
    };
    existing.totalDeduction = roundToTwo(
      existing.totalDeduction + (Number(log.totalDeduction) || 0)
    );
    existing.items.push({
      id: log.id,
      label: log.label,
      pointsPerUnit: Number(log.pointsPerUnit) || 0,
      qty: log.qty,
      totalDeduction: Number(log.totalDeduction) || 0,
      note: log.note,
      recordedBy: log.recordedBy,
      createdAt: log.createdAt,
    });
    map.set(log.participantId, existing);
  }
  return map;
}
