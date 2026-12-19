"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, Minimize2, RefreshCw, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { getRoundLabel } from "@/modules/bracket/generate";
import type {
  BracketMatchView,
  BracketParticipantLite,
} from "@/modules/bracket/types";

function formatClock(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export interface ProjectorCategoryLink {
  id: string;
  name: string;
  href: string;
}

export function BroadcastBracketView({
  eventTitle,
  categoryName,
  categories,
  activeCategoryId,
  matches,
  participants,
  intervalSeconds = 12,
}: {
  eventTitle: string;
  categoryName: string;
  categories?: ProjectorCategoryLink[];
  activeCategoryId?: string;
  matches: BracketMatchView[];
  participants: BracketParticipantLite[];
  intervalSeconds?: number;
}) {
  const router = useRouter();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isProjector, setIsProjector] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      setLastUpdated(formatClock(new Date()));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const tick = () => {
      if (document.hidden) return;
      router.refresh();
      setLastUpdated(formatClock(new Date()));
    };
    const timer = window.setInterval(tick, intervalSeconds * 1000);
    const onVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, intervalSeconds, router]);

  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsProjector(active);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  async function toggleProjector() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsProjector(true);
      } else {
        await document.exitFullscreen();
        setIsProjector(false);
      }
    } catch {
      setIsProjector((prev) => !prev);
    }
  }

  function handleManualRefresh() {
    router.refresh();
    setLastUpdated(formatClock(new Date()));
  }

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const totalRounds =
    matches.length > 0 ? Math.max(...matches.map((m) => m.round)) : 0;
  const bracketSize = totalRounds > 0 ? 1 << totalRounds : 0;
  const isSplitMode = bracketSize >= 16;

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

  // Normal inline controls shown when NOT in fullscreen broadcast mode
  if (!isProjector) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {champion ? (
            <div className="flex items-center gap-2 rounded-lg border border-[#2B468B]/30 bg-[#EEF2FA] px-3 py-1.5 text-sm">
              <Trophy className="size-4 text-[#2B468B]" />
              <span className="font-semibold text-[#1E336B]">
                Juara: {champion.name}
              </span>
            </div>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {lastUpdated ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                Diperbarui: {lastUpdated}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-white px-2.5 text-xs font-medium text-[#2B2F36] hover:bg-muted"
            >
              <span
                className={
                  autoRefresh
                    ? "size-2 rounded-full bg-[#D6000D]"
                    : "size-2 rounded-full bg-muted-foreground/40"
                }
              />
              Auto-Refresh: {autoRefresh ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-white px-2.5 text-xs font-medium text-[#2B2F36] hover:bg-muted"
            >
              <RefreshCw className="size-3.5" />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={toggleProjector}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Maximize2 className="size-3.5" />
              Mode Proyektor
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl bg-slate-950 p-4 sm:p-6">
          <div className={isSplitMode ? "min-w-[1100px]" : "min-w-[760px]"}>
            <BracketInnerBoard
              rounds={rounds}
              participantMap={participantMap}
              isSplitMode={isSplitMode}
              compact={false}
            />
          </div>
        </div>
      </div>
    );
  }

  // Dedicated 16:9 Fullscreen Broadcast View
  return (
    <div className="fixed inset-0 z-[100] flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-50">
      {/* 1-Line Broadcast Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/90 px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#2B468B] text-white">
            <Trophy className="size-4" />
          </div>
          <h1 className="truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
            {eventTitle}
          </h1>
          <span className="shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
            {categoryName}
          </span>
          {categories && categories.length > 1 ? (
            <div className="hidden items-center gap-1 pl-2 md:flex">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={cat.href}
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
                    cat.id === activeCategoryId
                      ? "bg-[#2B468B] text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  )}
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <span
              className={
                autoRefresh
                  ? "size-2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]"
                  : "size-2 rounded-full bg-slate-500"
              }
            />
            {autoRefresh ? "LIVE" : "PAUSED"}
            {lastUpdated ? (
              <span className="ml-1 font-mono text-[11px] font-normal text-slate-400">
                {lastUpdated}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={toggleProjector}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700"
          >
            <Minimize2 className="size-3.5" />
            Keluar Proyektor
          </button>
        </div>
      </header>

      {/* Champion Banner if finished */}
      {champion ? (
        <div className="flex shrink-0 items-center justify-center gap-3 border-b border-amber-500/20 bg-amber-500/10 py-2 text-sm">
          <Trophy className="size-4 text-amber-400" />
          <span className="font-semibold text-amber-200">
            JUARA {categoryName.toUpperCase()}:
          </span>
          <span className="font-extrabold text-white">{champion.name}</span>
        </div>
      ) : null}

      {/* Main 16:9 Inner Board */}
      <div className="flex min-h-0 flex-1 items-stretch overflow-hidden px-6 py-5">
        <BracketInnerBoard
          rounds={rounds}
          participantMap={participantMap}
          isSplitMode={isSplitMode}
          compact={isSplitMode}
        />
      </div>
    </div>
  );
}

function BracketInnerBoard({
  rounds,
  participantMap,
  isSplitMode,
  compact,
}: {
  rounds: { round: number; label: string; matches: BracketMatchView[] }[];
  participantMap: Map<string, BracketParticipantLite>;
  isSplitMode: boolean;
  compact: boolean;
}) {
  if (rounds.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
        Bagan turnamen belum dibuat untuk jenjang ini.
      </div>
    );
  }

  if (!isSplitMode) {
    return (
      <div className="flex h-full w-full flex-col gap-3">
        {/* Aligned Round Titles */}
        <div className="flex shrink-0 items-center gap-0">
          {rounds.map((r, rIdx) => (
            <div
              key={r.round}
              className="flex flex-1 items-center"
            >
              <div className="flex-1 rounded-md border border-slate-800 bg-slate-900 px-3 py-1.5 text-center">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-300">
                  {r.label}
                </span>
              </div>
              {rIdx < rounds.length - 1 ? <div className="w-8 shrink-0" /> : null}
            </div>
          ))}
        </div>

        {/* Columns with exact orthogonal connectors */}
        <div className="flex min-h-0 flex-1 items-stretch gap-0">
          {rounds.map((r, rIdx) => (
            <RoundColumn
              key={r.round}
              matches={r.matches}
              participantMap={participantMap}
              showRightConnector={rIdx < rounds.length - 1}
              side="left"
              compact={compact}
            />
          ))}
        </div>
      </div>
    );
  }

  // Split Symmetric Bracket (>= 16 teams): Left half -> Center Final -> Right half
  const finalRound = rounds[rounds.length - 1];
  const earlierRounds = rounds.slice(0, -1);

  return (
    <div className="flex h-full w-full flex-col gap-3">
      {/* Aligned Headers */}
      <div className="flex shrink-0 items-center">
        {earlierRounds.map((r) => (
          <div key={`lh-${r.round}`} className="flex flex-1 items-center">
            <div className="flex-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300">
                {r.label}
              </span>
            </div>
            <div className="w-5 shrink-0" />
          </div>
        ))}

        <div className="w-44 shrink-0 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
            {finalRound.label}
          </span>
        </div>

        {[...earlierRounds].reverse().map((r) => (
          <div key={`rh-${r.round}`} className="flex flex-1 items-center">
            <div className="w-5 shrink-0" />
            <div className="flex-1 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300">
                {r.label}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Symmetric Split Columns */}
      <div className="flex min-h-0 flex-1 items-stretch">
        {earlierRounds.map((r) => (
          <RoundColumn
            key={`lc-${r.round}`}
            matches={r.matches.slice(0, Math.ceil(r.matches.length / 2))}
            participantMap={participantMap}
            showRightConnector
            side="left"
            compact
          />
        ))}

        <div className="flex w-44 shrink-0 flex-col justify-center">
          {finalRound.matches.map((m) => (
            <MatchCard
              key={m.id}
              match={m}
              participantMap={participantMap}
              compact={false}
              isFinal
            />
          ))}
        </div>

        {[...earlierRounds].reverse().map((r) => (
          <RoundColumn
            key={`rc-${r.round}`}
            matches={r.matches.slice(Math.ceil(r.matches.length / 2))}
            participantMap={participantMap}
            showLeftConnector
            side="right"
            compact
          />
        ))}
      </div>
    </div>
  );
}

function RoundColumn({
  matches,
  participantMap,
  showRightConnector = false,
  showLeftConnector = false,
  side,
  compact,
}: {
  matches: BracketMatchView[];
  participantMap: Map<string, BracketParticipantLite>;
  showRightConnector?: boolean;
  showLeftConnector?: boolean;
  side: "left" | "right";
  compact: boolean;
}) {
  const connectorWidth = compact ? "w-5" : "w-8";

  // Group into vertical pairs so orthogonal bracket connector hits exact centerlines
  const hasPairs = (showRightConnector || showLeftConnector) && matches.length >= 2;
  const groups: BracketMatchView[][] = [];
  if (hasPairs) {
    for (let i = 0; i < matches.length; i += 2) {
      groups.push(matches.slice(i, i + 2));
    }
  } else {
    for (const m of matches) groups.push([m]);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-around gap-1">
      {groups.map((pair, gIdx) => {
        const pairHasWinner = pair.some((m) => m.status === "FINISHED" && m.winnerId);
        const lineColor = pairHasWinner ? "border-sky-400/80" : "border-slate-700";

        return (
          <div key={gIdx} className="relative flex flex-1 items-stretch">
            {showLeftConnector ? (
              <div className={cn("relative shrink-0", connectorWidth)}>
                {pair.length === 2 ? (
                  <>
                    <span
                      className={cn(
                        "absolute top-1/4 bottom-1/4 left-1/2 w-1/2 border-y border-l",
                        lineColor
                      )}
                    />
                    <span
                      className={cn(
                        "absolute top-1/2 left-0 w-1/2 border-t",
                        lineColor
                      )}
                    />
                  </>
                ) : (
                  <span
                    className={cn(
                      "absolute top-1/2 inset-x-0 border-t",
                      lineColor
                    )}
                  />
                )}
              </div>
            ) : null}

            <div className="flex flex-1 flex-col justify-around gap-1.5">
              {pair.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  participantMap={participantMap}
                  compact={compact}
                />
              ))}
            </div>

            {showRightConnector ? (
              <div className={cn("relative shrink-0", connectorWidth)}>
                {pair.length === 2 ? (
                  <>
                    <span
                      className={cn(
                        "absolute top-1/4 right-1/2 bottom-1/4 left-0 border-y border-r",
                        lineColor
                      )}
                    />
                    <span
                      className={cn(
                        "absolute top-1/2 right-0 w-1/2 border-t",
                        lineColor
                      )}
                    />
                  </>
                ) : (
                  <span
                    className={cn(
                      "absolute top-1/2 inset-x-0 border-t",
                      lineColor
                    )}
                  />
                )}
              </div>
            ) : null}
            <span className="sr-only">{side}</span>
          </div>
        );
      })}
    </div>
  );
}

function MatchCard({
  match,
  participantMap,
  compact,
  isFinal = false,
}: {
  match: BracketMatchView;
  participantMap: Map<string, BracketParticipantLite>;
  compact: boolean;
  isFinal?: boolean;
}) {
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
    <div
      className={cn(
        "relative flex flex-col overflow-hidden rounded-lg border bg-slate-900 text-slate-100 shadow-sm",
        compact ? "h-[58px]" : "h-[68px]",
        isLive
          ? "border-rose-500 ring-1 ring-rose-500/40"
          : isFinal
            ? "border-amber-400/60 ring-1 ring-amber-400/20"
            : isBye
              ? "border-slate-800/80 opacity-65"
              : "border-slate-800"
      )}
    >
      {isLive ? (
        <span className="absolute -top-0.5 right-1.5 z-10 inline-flex items-center gap-1 rounded-b bg-rose-600 px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-white">
          <span className="size-1 rounded-full bg-white" />
          LIVE
        </span>
      ) : null}

      <BroadcastSlotRow
        label={teamA?.name ?? (isBye ? "BYE" : "TBD")}
        score={match.scoreA}
        isWinner={aWon}
        isLoser={isFinished && !aWon && Boolean(teamA)}
        isMuted={!teamA}
      />
      <div className="h-px bg-slate-800" />
      <BroadcastSlotRow
        label={teamB?.name ?? (isBye ? "BYE" : "TBD")}
        score={match.scoreB}
        isWinner={bWon}
        isLoser={isFinished && !bWon && Boolean(teamB)}
        isMuted={!teamB}
      />
    </div>
  );
}

function BroadcastSlotRow({
  label,
  score,
  isWinner,
  isLoser,
  isMuted,
}: {
  label: string;
  score: number | null;
  isWinner: boolean;
  isLoser: boolean;
  isMuted: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-1 items-center justify-between gap-2 px-2.5",
        isWinner ? "bg-sky-500/15" : "",
        isLoser ? "opacity-45" : ""
      )}
    >
      <span
        className={cn(
          "truncate text-xs font-medium",
          isWinner
            ? "font-bold text-white"
            : isMuted
              ? "italic text-slate-500"
              : "text-slate-100"
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "flex h-5 min-w-7 shrink-0 items-center justify-center rounded px-1 font-mono text-xs tabular-nums",
          isWinner
            ? "bg-sky-500 font-extrabold text-slate-950"
            : "bg-slate-800 text-slate-300"
        )}
      >
        {score !== null ? score : "–"}
      </span>
    </div>
  );
}
