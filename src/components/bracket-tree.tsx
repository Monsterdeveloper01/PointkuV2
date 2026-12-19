import { Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getRoundLabel } from "@/modules/bracket/generate";
import type {
  BracketMatchView,
  BracketParticipantLite,
} from "@/modules/bracket/types";

export function BracketTree({
  matches,
  participants,
}: {
  matches: BracketMatchView[];
  participants: BracketParticipantLite[];
}) {
  if (matches.length === 0) {
    return (
      <div className="rounded-xl border border-dashed bg-white px-6 py-12 text-center text-sm text-muted-foreground">
        Bagan turnamen belum dibuat untuk jenjang ini.
      </div>
    );
  }

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const totalRounds = Math.max(...matches.map((m) => m.round));

  const rounds: { round: number; label: string; matches: BracketMatchView[] }[] =
    [];
  for (let r = 1; r <= totalRounds; r++) {
    rounds.push({
      round: r,
      label: getRoundLabel(r, totalRounds),
      matches: matches
        .filter((m) => m.round === r)
        .sort((a, b) => a.matchOrder - b.matchOrder),
    });
  }

  const finalMatch = rounds[rounds.length - 1]?.matches[0];
  const champion =
    finalMatch?.status === "FINISHED" && finalMatch.winnerId
      ? participantMap.get(finalMatch.winnerId)
      : null;

  return (
    <div className="space-y-4">
      {champion ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2B468B]/30 bg-[#EEF2FA] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-[#2B468B] text-white">
              <Trophy className="size-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2B468B]">
                Juara Turnamen
              </p>
              <p className="text-base font-extrabold text-[#2B2F36]">
                {champion.name}
                <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                  {champion.code}
                </span>
              </p>
            </div>
          </div>
          <Badge className="bg-[#2B468B] text-white">Selesai</Badge>
        </div>
      ) : null}

      <div className="overflow-x-auto pb-4">
        <div className="flex min-w-max items-stretch gap-8 px-1 py-2">
          {rounds.map((roundGroup, roundIndex) => {
            const isLastRound = roundIndex === rounds.length - 1;
            return (
              <div
                key={roundGroup.round}
                className="flex w-64 shrink-0 flex-col gap-3"
              >
                <div className="flex items-center justify-between rounded-lg border bg-[#F8FAFC] px-3 py-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#2B468B]">
                    {roundGroup.label}
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {roundGroup.matches.length} laga
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-around gap-4">
                  {roundGroup.matches.map((match) => {
                    const teamA = match.participantAId
                      ? participantMap.get(match.participantAId)
                      : null;
                    const teamB = match.participantBId
                      ? participantMap.get(match.participantBId)
                      : null;
                    const isBye =
                      match.round === 1 &&
                      match.status === "FINISHED" &&
                      ((teamA && !teamB) || (!teamA && teamB));
                    const isLive = match.status === "LIVE";
                    const isFinished = match.status === "FINISHED";
                    const aWon = isFinished && match.winnerId === match.participantAId && match.participantAId !== null;
                    const bWon = isFinished && match.winnerId === match.participantBId && match.participantBId !== null;

                    return (
                      <div key={match.id} className="relative flex items-center">
                        <div
                          className={cn(
                            "w-full overflow-hidden rounded-xl border bg-white shadow-xs transition-colors",
                            isLive
                              ? "border-[#D6000D] ring-1 ring-[#D6000D]/20"
                              : isFinished
                                ? "border-[#2B468B]/30"
                                : "border-border"
                          )}
                        >
                          <div className="flex items-center justify-between border-b bg-[#F8FAFC] px-2.5 py-1 text-[10px]">
                            <span className="font-semibold text-muted-foreground tabular-nums">
                              Laga #{match.matchOrder}
                            </span>
                            {isLive ? (
                              <span className="inline-flex items-center gap-1 font-bold text-[#D6000D]">
                                <span className="size-1.5 rounded-full bg-[#D6000D]" />
                                LIVE
                              </span>
                            ) : isBye ? (
                              <span className="font-medium text-[#2B468B]">
                                BYE
                              </span>
                            ) : isFinished ? (
                              <span className="font-medium text-emerald-700">
                                Selesai
                              </span>
                            ) : (
                              <span className="text-muted-foreground">
                                Menunggu
                              </span>
                            )}
                          </div>

                          <div className="divide-y">
                            <SlotRow
                              label={teamA?.name ?? (isBye ? "BYE" : "TBD")}
                              code={teamA?.code}
                              score={match.scoreA}
                              isWinner={aWon}
                              isMuted={!teamA}
                            />
                            <SlotRow
                              label={teamB?.name ?? (isBye ? "BYE" : "TBD")}
                              code={teamB?.code}
                              score={match.scoreB}
                              isWinner={bWon}
                              isMuted={!teamB}
                            />
                          </div>
                        </div>

                        {/* Horizontal connector stub toward next round */}
                        {!isLastRound ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 -right-8 h-px w-8 bg-border"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SlotRow({
  label,
  code,
  score,
  isWinner,
  isMuted,
}: {
  label: string;
  code?: string;
  score: number | null;
  isWinner: boolean;
  isMuted: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 px-3 py-2 text-sm",
        isWinner ? "bg-[#EEF2FA] font-bold text-[#1E336B]" : ""
      )}
    >
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-xs sm:text-sm",
            isMuted && !isWinner ? "italic text-muted-foreground" : ""
          )}
        >
          {label}
        </p>
        {code ? (
          <p className="font-mono text-[10px] font-normal text-muted-foreground">
            {code}
          </p>
        ) : null}
      </div>
      <span
        className={cn(
          "min-w-6 text-right font-mono text-sm tabular-nums",
          isWinner ? "font-extrabold text-[#2B468B]" : "text-muted-foreground"
        )}
      >
        {score !== null ? score : "—"}
      </span>
    </div>
  );
}
