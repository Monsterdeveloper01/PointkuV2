export type TournamentFormat = "KNOCKOUT" | "ROUND_ROBIN" | "GROUP_KNOCKOUT";

export interface GroupStandingRow {
  participantId: string;
  code: string;
  name: string;
  mp: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  rank: number;
}

export interface GroupMatchLite {
  id: string;
  groupId: string | null;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  isDraw: boolean;
  status: string;
  winnerId: string | null;
}

export function normalizeTournamentFormat(raw: string | null | undefined): TournamentFormat {
  if (raw === "ROUND_ROBIN") return "ROUND_ROBIN";
  if (raw === "GROUP_KNOCKOUT") return "GROUP_KNOCKOUT";
  return "KNOCKOUT";
}

export function generateRoundRobinPairs(
  participantIds: string[],
  doubleRound = false
): { participantAId: string; participantBId: string; round: number; matchOrder: number }[] {
  const unique = Array.from(new Set(participantIds.filter(Boolean)));
  if (unique.length < 2) return [];

  const list = unique.length % 2 === 0 ? [...unique] : [...unique, "__BYE__"];
  const n = list.length;
  const totalRounds = n - 1;
  const pairs: {
    participantAId: string;
    participantBId: string;
    round: number;
    matchOrder: number;
  }[] = [];

  for (let r = 0; r < totalRounds; r++) {
    let order = 1;
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== "__BYE__" && b !== "__BYE__") {
        pairs.push({
          participantAId: a,
          participantBId: b,
          round: r + 1,
          matchOrder: order++,
        });
      }
    }
    // Rotate all except index 0
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  if (doubleRound) {
    const firstLeg = [...pairs];
    for (const m of firstLeg) {
      pairs.push({
        participantAId: m.participantBId,
        participantBId: m.participantAId,
        round: m.round + totalRounds,
        matchOrder: m.matchOrder,
      });
    }
  }

  return pairs;
}

export function computeGroupStandings(params: {
  teams: { id: string; code: string; name: string }[];
  matches: GroupMatchLite[];
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
}): GroupStandingRow[] {
  const { teams, matches, pointsWin, pointsDraw, pointsLoss } = params;
  const map = new Map<string, Omit<GroupStandingRow, "rank">>();

  for (const t of teams) {
    map.set(t.id, {
      participantId: t.id,
      code: t.code,
      name: t.name,
      mp: 0,
      w: 0,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      pts: 0,
    });
  }

  for (const m of matches) {
    if (m.status !== "FINISHED") continue;
    if (!m.participantAId || !m.participantBId) continue;
    const rowA = map.get(m.participantAId);
    const rowB = map.get(m.participantBId);
    if (!rowA || !rowB) continue;

    const scoreA = m.scoreA ?? 0;
    const scoreB = m.scoreB ?? 0;

    rowA.mp += 1;
    rowB.mp += 1;
    rowA.gf += scoreA;
    rowA.ga += scoreB;
    rowB.gf += scoreB;
    rowB.ga += scoreA;

    if (m.isDraw || scoreA === scoreB) {
      rowA.d += 1;
      rowB.d += 1;
      rowA.pts += pointsDraw;
      rowB.pts += pointsDraw;
    } else if (scoreA > scoreB || m.winnerId === m.participantAId) {
      rowA.w += 1;
      rowB.l += 1;
      rowA.pts += pointsWin;
      rowB.pts += pointsLoss;
    } else {
      rowB.w += 1;
      rowA.l += 1;
      rowB.pts += pointsWin;
      rowA.pts += pointsLoss;
    }
  }

  const rows = [...map.values()].map((r) => ({
    ...r,
    gd: r.gf - r.ga,
  }));

  rows.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.name.localeCompare(b.name);
  });

  return rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
}

/**
 * Standard cross-group knockout seeding:
 * For 2 groups (A, B) with top 2 advancing -> [A1, B2, B1, A2] (so A1 vs B2, B1 vs A2).
 * For general groups, pairs rank i winner against reversed next group runner-up.
 */
export function buildCrossGroupKnockoutSeeds(
  orderedGroupStandings: GroupStandingRow[][],
  advancePerGroup: number
): string[] {
  const numGroups = orderedGroupStandings.length;
  if (numGroups === 0 || advancePerGroup <= 0) return [];

  if (numGroups === 2 && advancePerGroup === 2) {
    const [gA, gB] = orderedGroupStandings;
    return [
      gA[0]?.participantId,
      gB[1]?.participantId,
      gB[0]?.participantId,
      gA[1]?.participantId,
    ].filter((id): id is string => Boolean(id));
  }

  const result: string[] = [];
  for (let i = 0; i < numGroups; i += 2) {
    const left = orderedGroupStandings[i] ?? [];
    const right = orderedGroupStandings[i + 1];
    if (!right) {
      for (let r = 0; r < advancePerGroup; r++) {
        if (left[r]) result.push(left[r].participantId);
      }
      continue;
    }
    for (let r = 0; r < advancePerGroup; r++) {
      const oppIdx = advancePerGroup - 1 - r;
      if (left[r]) result.push(left[r].participantId);
      if (right[oppIdx]) result.push(right[oppIdx].participantId);
    }
  }
  return result;
}
