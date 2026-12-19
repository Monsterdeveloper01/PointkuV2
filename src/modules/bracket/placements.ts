export interface BracketPlacementParticipant {
  id: string;
  code: string;
  name: string;
}

export interface BracketPlacementSummary {
  hasMatches: boolean;
  isComplete: boolean;
  champion: BracketPlacementParticipant | null;
  runnerUp: BracketPlacementParticipant | null;
  semifinalists: BracketPlacementParticipant[];
}

export function deriveBracketPlacements(
  matches: readonly {
    round: number;
    participantAId: string | null;
    participantBId: string | null;
    winnerId: string | null;
    status: string;
  }[],
  participants: readonly BracketPlacementParticipant[]
): BracketPlacementSummary {
  if (matches.length === 0) {
    return {
      hasMatches: false,
      isComplete: false,
      champion: null,
      runnerUp: null,
      semifinalists: [],
    };
  }

  const pMap = new Map(participants.map((p) => [p.id, p]));
  const totalRounds = Math.max(...matches.map((m) => m.round));
  const finalMatch = matches.find((m) => m.round === totalRounds);
  const isComplete = Boolean(
    finalMatch?.status === "FINISHED" && finalMatch.winnerId
  );

  const champion =
    isComplete && finalMatch?.winnerId
      ? (pMap.get(finalMatch.winnerId) ?? null)
      : null;

  const runnerUpId =
    isComplete && finalMatch?.winnerId
      ? finalMatch.winnerId === finalMatch.participantAId
        ? finalMatch.participantBId
        : finalMatch.participantAId
      : null;
  const runnerUp = runnerUpId ? (pMap.get(runnerUpId) ?? null) : null;

  const semifinalists: BracketPlacementParticipant[] =
    totalRounds >= 2
      ? matches
          .filter((m) => m.round === totalRounds - 1 && m.status === "FINISHED")
          .map((m) => {
            const loserId =
              m.winnerId === m.participantAId
                ? m.participantBId
                : m.participantAId;
            return loserId ? (pMap.get(loserId) ?? null) : null;
          })
          .filter((p): p is BracketPlacementParticipant => Boolean(p))
      : [];

  return {
    hasMatches: true,
    isComplete,
    champion,
    runnerUp,
    semifinalists,
  };
}
