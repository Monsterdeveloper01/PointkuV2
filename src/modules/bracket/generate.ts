import type { BracketSeedMode, GeneratedMatchNode } from "./types";

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getRoundLabel(round: number, totalRounds: number): string {
  const remaining = totalRounds - round;
  if (remaining <= 0) return "Final";
  if (remaining === 1) return "Semifinal";
  if (remaining === 2) return "Perempat Final";
  const teamsInRound = 1 << (remaining + 1);
  return `Babak ${teamsInRound} Besar`;
}

/**
 * Generates a single-elimination bracket with automatic BYE advancement.
 * Supports non-power-of-2 participant counts cleanly without empty vs empty matches.
 */
export function generateSingleEliminationMatches(
  participantIds: readonly string[],
  mode: BracketSeedMode = "SEEDED"
): GeneratedMatchNode[] {
  const uniqueIds = Array.from(new Set(participantIds.filter(Boolean)));
  if (uniqueIds.length < 2) {
    throw new Error("Minimal 2 peserta diperlukan untuk membuat bagan.");
  }

  const ordered = mode === "RANDOM" ? shuffle(uniqueIds) : [...uniqueIds];
  const count = ordered.length;
  const bracketSize = 1 << Math.ceil(Math.log2(count));
  const totalRounds = Math.log2(bracketSize);
  const byeCount = bracketSize - count;

  const nodesByRound: GeneratedMatchNode[][] = [];

  for (let round = 1; round <= totalRounds; round++) {
    const matchesInRound = bracketSize >> round;
    const roundNodes: GeneratedMatchNode[] = [];
    for (let order = 0; order < matchesInRound; order++) {
      roundNodes.push({
        tempId: `r${round}-m${order + 1}`,
        round,
        matchOrder: order + 1,
        participantAId: null,
        participantBId: null,
        winnerId: null,
        nextTempId: null,
        nextSlot: null,
        status: "PENDING",
      });
    }
    nodesByRound.push(roundNodes);
  }

  // Link each match to its parent match in the next round
  for (let r = 0; r < totalRounds - 1; r++) {
    const currentRound = nodesByRound[r];
    const nextRound = nodesByRound[r + 1];
    for (let i = 0; i < currentRound.length; i++) {
      currentRound[i].nextTempId = nextRound[Math.floor(i / 2)].tempId;
      currentRound[i].nextSlot = i % 2 === 0 ? "A" : "B";
    }
  }

  // Populate Round 1: give BYEs to the first `byeCount` matches so no match is null vs null
  const round1 = nodesByRound[0];
  let cursor = 0;

  for (let i = 0; i < round1.length; i++) {
    const match = round1[i];
    if (i < byeCount) {
      match.participantAId = ordered[cursor++] ?? null;
      match.participantBId = null;
      if (match.participantAId) {
        match.winnerId = match.participantAId;
        match.status = "FINISHED";
      }
    } else {
      match.participantAId = ordered[cursor++] ?? null;
      match.participantBId = ordered[cursor++] ?? null;
    }
  }

  // Auto-advance Round 1 BYE winners into Round 2
  if (totalRounds > 1) {
    const round2 = nodesByRound[1];
    const byTempId = new Map(round2.map((m) => [m.tempId, m]));
    for (const match of round1) {
      if (match.status === "FINISHED" && match.winnerId && match.nextTempId) {
        const nextMatch = byTempId.get(match.nextTempId);
        if (!nextMatch) continue;
        if (match.nextSlot === "A") {
          nextMatch.participantAId = match.winnerId;
        } else {
          nextMatch.participantBId = match.winnerId;
        }
      }
    }
  }

  return nodesByRound.flat();
}

export interface SlotValidationResult {
  ok: boolean;
  errors: string[];
  byeCount: number;
}

/**
 * Validates manually arranged Round 1 bracket slots before building matches.
 * `slots.length` must be a power of 2 >= 2 (e.g. 2, 4, 8, 16, 32).
 */
export function validateBracketSlots(
  slots: readonly (string | null)[],
  validParticipantIds: readonly string[]
): SlotValidationResult {
  const errors: string[] = [];
  const validSet = new Set(validParticipantIds);
  const slotCount = slots.length;

  const isPowerOfTwo =
    slotCount >= 2 && (slotCount & (slotCount - 1)) === 0;
  if (!isPowerOfTwo) {
    errors.push("Skala bagan harus kelipatan pangkat 2 (2, 4, 8, 16, atau 32 slot).");
    return { ok: false, errors, byeCount: 0 };
  }

  const placed = new Set<string>();
  const duplicates = new Set<string>();

  for (const id of slots) {
    if (!id) continue;
    if (!validSet.has(id)) {
      errors.push("Terdapat peserta tidak valid di dalam slot bagan.");
      continue;
    }
    if (placed.has(id)) {
      duplicates.add(id);
    }
    placed.add(id);
  }

  if (duplicates.size > 0) {
    errors.push(
      `Terdapat ${duplicates.size} peserta yang masuk lebih dari 1 slot. Setiap peserta hanya boleh menempati 1 slot.`
    );
  }

  const missingCount = validParticipantIds.filter((id) => !placed.has(id)).length;
  if (missingCount > 0) {
    errors.push(
      `Masih ada ${missingCount} peserta yang belum ditempatkan ke dalam bagan.`
    );
  }

  let byeCount = 0;
  let emptyMatches = 0;
  for (let i = 0; i < slotCount; i += 2) {
    const a = slots[i];
    const b = slots[i + 1];
    if (!a && !b) {
      emptyMatches += 1;
    } else if (!a || !b) {
      byeCount += 1;
    }
  }

  if (emptyMatches > 0) {
    errors.push(
      `Terdapat ${emptyMatches} pertandingan kosong tanpa peserta sama sekali (Kosong vs Kosong). Isi minimal 1 tim atau perkecil skala bagan.`
    );
  }

  return { ok: errors.length === 0, errors, byeCount };
}

/**
 * Generates a complete single-elimination bracket directly from panitia-arranged Round 1 slots.
 * Single-team matches automatically resolve as BYE and advance the team to Round 2.
 */
export function generateSingleEliminationFromSlots(
  slots: readonly (string | null)[],
  validParticipantIds: readonly string[]
): GeneratedMatchNode[] {
  const validation = validateBracketSlots(slots, validParticipantIds);
  if (!validation.ok) {
    throw new Error(validation.errors[0] ?? "Susunan slot bagan tidak valid.");
  }

  const bracketSize = slots.length;
  const totalRounds = Math.log2(bracketSize);
  const nodesByRound: GeneratedMatchNode[][] = [];

  for (let round = 1; round <= totalRounds; round++) {
    const matchesInRound = bracketSize >> round;
    const roundNodes: GeneratedMatchNode[] = [];
    for (let order = 0; order < matchesInRound; order++) {
      roundNodes.push({
        tempId: `r${round}-m${order + 1}`,
        round,
        matchOrder: order + 1,
        participantAId: null,
        participantBId: null,
        winnerId: null,
        nextTempId: null,
        nextSlot: null,
        status: "PENDING",
      });
    }
    nodesByRound.push(roundNodes);
  }

  for (let r = 0; r < totalRounds - 1; r++) {
    const currentRound = nodesByRound[r];
    const nextRound = nodesByRound[r + 1];
    for (let i = 0; i < currentRound.length; i++) {
      currentRound[i].nextTempId = nextRound[Math.floor(i / 2)].tempId;
      currentRound[i].nextSlot = i % 2 === 0 ? "A" : "B";
    }
  }

  const round1 = nodesByRound[0];
  for (let i = 0; i < round1.length; i++) {
    const a = slots[i * 2] ?? null;
    const b = slots[i * 2 + 1] ?? null;
    const match = round1[i];
    match.participantAId = a;
    match.participantBId = b;

    if ((a && !b) || (!a && b)) {
      match.winnerId = a ?? b;
      match.status = "FINISHED";
    }
  }

  if (totalRounds > 1) {
    const round2 = nodesByRound[1];
    const byTempId = new Map(round2.map((m) => [m.tempId, m]));
    for (const match of round1) {
      if (match.status === "FINISHED" && match.winnerId && match.nextTempId) {
        const nextMatch = byTempId.get(match.nextTempId);
        if (!nextMatch) continue;
        if (match.nextSlot === "A") {
          nextMatch.participantAId = match.winnerId;
        } else {
          nextMatch.participantBId = match.winnerId;
        }
      }
    }
  }

  return nodesByRound.flat();
}
