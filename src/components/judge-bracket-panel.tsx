"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  GitFork,
  LayoutList,
  Minus,
  Plus,
  Save,
  Trophy,
} from "lucide-react";
import {
  finishMatchAction,
  saveJudgeGroupMatchScoreAction,
  updateMatchScoreAction,
} from "@/app/juri/actions";
import { TournamentStandingsView } from "@/components/tournament-standings-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getRoundLabel } from "@/modules/bracket/generate";
import type { GroupStandingRow } from "@/modules/bracket/group-stage";
import type {
  BracketMatchView,
  BracketParticipantLite,
} from "@/modules/bracket/types";

export interface JudgeBracketMatchItem extends BracketMatchView {
  categoryId: string;
  categoryName: string;
  totalRounds: number;
}

export interface JudgeGroupMatchItem {
  id: string;
  categoryId: string;
  categoryName: string;
  groupId: string | null;
  groupName: string;
  round: number;
  matchOrder: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  isDraw: boolean;
  status: string;
  winnerId: string | null;
}

export interface JudgeTournamentGroupItem {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string;
  sortOrder: number;
}

export function JudgeBracketPanel({
  matches,
  participants,
  groupMatches = [],
  groupStandings = {},
  groups = [],
  advancePerGroup = 0,
}: {
  matches: JudgeBracketMatchItem[];
  participants: BracketParticipantLite[];
  groupMatches?: JudgeGroupMatchItem[];
  groupStandings?: Record<string, GroupStandingRow[]>;
  groups?: JudgeTournamentGroupItem[];
  advancePerGroup?: number | Record<string, number>;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const hasGroupSection = groups.length > 0 || groupMatches.length > 0;
  const hasPlayableGroup = groupMatches.some(
    (m) => m.status !== "FINISHED" && m.participantAId && m.participantBId
  );

  const [activeStage, setActiveStage] = useState<"GROUP" | "KNOCKOUT">(() => {
    if (!hasGroupSection) return "KNOCKOUT";
    if (matches.length === 0) return "GROUP";
    return hasPlayableGroup ? "GROUP" : "KNOCKOUT";
  });

  const [showStandings, setShowStandings] = useState(false);

  const [scores, setScores] = useState<Record<string, { a: number; b: number }>>(
    () => {
      const init: Record<string, { a: number; b: number }> = {};
      for (const m of matches) {
        init[m.id] = { a: m.scoreA ?? 0, b: m.scoreB ?? 0 };
      }
      for (const m of groupMatches) {
        init[m.id] = { a: m.scoreA ?? 0, b: m.scoreB ?? 0 };
      }
      return init;
    }
  );
  const [pendingWinner, setPendingWinner] = useState<{
    match: JudgeBracketMatchItem;
    winnerId: string;
    winnerName: string;
  } | null>(null);
  const [pendingGroupFinish, setPendingGroupFinish] = useState<{
    match: JudgeGroupMatchItem;
    scoreA: number;
    scoreB: number;
    summaryText: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    matchId: string;
    type: "error" | "success";
    text: string;
  } | null>(null);

  const participantMap = new Map(participants.map((p) => [p.id, p]));

  const playableMatches = matches.filter(
    (m) => m.status !== "FINISHED" && m.participantAId && m.participantBId
  );
  const finishedMatches = matches.filter((m) => m.status === "FINISHED");

  const playableGroupMatches = groupMatches.filter(
    (m) => m.status !== "FINISHED" && m.participantAId && m.participantBId
  );
  const finishedGroupMatches = groupMatches.filter(
    (m) => m.status === "FINISHED"
  );

  function getHighlightTopN(categoryId: string | null): number {
    if (typeof advancePerGroup === "number") return advancePerGroup;
    if (categoryId && typeof advancePerGroup[categoryId] === "number") {
      return advancePerGroup[categoryId];
    }
    return 0;
  }

  function adjustScore(matchId: string, side: "a" | "b", delta: number) {
    setScores((prev) => {
      const cur = prev[matchId] ?? { a: 0, b: 0 };
      const nextVal = Math.max(0, Math.min(9999, cur[side] + delta));
      return {
        ...prev,
        [matchId]: { ...cur, [side]: nextVal },
      };
    });
  }

  function handleSaveScore(matchId: string) {
    const cur = scores[matchId] ?? { a: 0, b: 0 };
    setFeedback(null);
    startTransition(async () => {
      const res = await updateMatchScoreAction({
        matchId,
        scoreA: cur.a,
        scoreB: cur.b,
      });
      if (!res.ok) {
        setFeedback({ matchId, type: "error", text: res.error });
        return;
      }
      setFeedback({
        matchId,
        type: "success",
        text: "Skor sementara tersimpan (LIVE).",
      });
      router.refresh();
    });
  }

  function handleFinish(match: JudgeBracketMatchItem, winnerId: string) {
    const winnerName = participantMap.get(winnerId)?.name ?? "tim terpilih";
    setPendingWinner({ match, winnerId, winnerName });
  }

  function confirmFinish() {
    if (!pendingWinner) return;
    const { match, winnerId, winnerName } = pendingWinner;
    const cur = scores[match.id] ?? { a: 0, b: 0 };
    setFeedback(null);
    startTransition(async () => {
      const res = await finishMatchAction({
        matchId: match.id,
        scoreA: cur.a,
        scoreB: cur.b,
        winnerId,
      });
      setPendingWinner(null);
      if (!res.ok) {
        setFeedback({ matchId: match.id, type: "error", text: res.error });
        return;
      }
      setFeedback({
        matchId: match.id,
        type: "success",
        text: `${winnerName} ditetapkan sebagai pemenang dan maju ke babak berikutnya.`,
      });
      router.refresh();
    });
  }

  function handleSaveGroupScore(matchId: string) {
    const cur = scores[matchId] ?? { a: 0, b: 0 };
    setFeedback(null);
    startTransition(async () => {
      const res = await saveJudgeGroupMatchScoreAction(
        matchId,
        cur.a,
        cur.b,
        "LIVE"
      );
      if (!res.ok) {
        setFeedback({ matchId, type: "error", text: res.error });
        return;
      }
      setFeedback({
        matchId,
        type: "success",
        text:
          cur.a === cur.b
            ? `Skor sementara seri (${cur.a}–${cur.b}) tersimpan (LIVE).`
            : `Skor sementara (${cur.a}–${cur.b}) tersimpan (LIVE).`,
      });
      router.refresh();
    });
  }

  function handleRequestGroupFinish(match: JudgeGroupMatchItem) {
    const cur = scores[match.id] ?? { a: 0, b: 0 };
    const teamA = match.participantAId
      ? participantMap.get(match.participantAId)
      : null;
    const teamB = match.participantBId
      ? participantMap.get(match.participantBId)
      : null;
    const summaryText =
      cur.a === cur.b
        ? `SERI ${teamA?.name ?? "Tim A"} ${cur.a}–${cur.b} ${teamB?.name ?? "Tim B"}`
        : cur.a > cur.b
          ? `${teamA?.name ?? "Tim A"} menang ${cur.a}–${cur.b} atas ${teamB?.name ?? "Tim B"}`
          : `${teamB?.name ?? "Tim B"} menang ${cur.b}–${cur.a} atas ${teamA?.name ?? "Tim A"}`;

    setPendingGroupFinish({
      match,
      scoreA: cur.a,
      scoreB: cur.b,
      summaryText,
    });
  }

  function confirmGroupFinish() {
    if (!pendingGroupFinish) return;
    const { match, scoreA, scoreB, summaryText } = pendingGroupFinish;
    setFeedback(null);
    startTransition(async () => {
      const res = await saveJudgeGroupMatchScoreAction(
        match.id,
        scoreA,
        scoreB,
        "FINISHED"
      );
      setPendingGroupFinish(null);
      if (!res.ok) {
        setFeedback({ matchId: match.id, type: "error", text: res.error });
        return;
      }
      setFeedback({
        matchId: match.id,
        type: "success",
        text: `Pertandingan grup selesai (${summaryText}). Klasemen diperbarui.`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {hasGroupSection ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs">
          <div className="flex flex-1 flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveStage("GROUP")}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors sm:flex-initial ${
                activeStage === "GROUP"
                  ? "bg-[#2B468B] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#2B2F36]"
              }`}
            >
              <LayoutList className="size-4" />
              Fase Grup
              <Badge
                variant={activeStage === "GROUP" ? "secondary" : "outline"}
                className={
                  activeStage === "GROUP"
                    ? "bg-white/20 text-white hover:bg-white/20"
                    : "text-[10px]"
                }
              >
                {playableGroupMatches.length}
              </Badge>
            </button>
            <button
              type="button"
              onClick={() => setActiveStage("KNOCKOUT")}
              className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors sm:flex-initial ${
                activeStage === "KNOCKOUT"
                  ? "bg-[#2B468B] text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#2B2F36]"
              }`}
            >
              <GitFork className="size-4" />
              Babak Gugur
              <Badge
                variant={activeStage === "KNOCKOUT" ? "secondary" : "outline"}
                className={
                  activeStage === "KNOCKOUT"
                    ? "bg-white/20 text-white hover:bg-white/20"
                    : "text-[10px]"
                }
              >
                {playableMatches.length}
              </Badge>
            </button>
          </div>

          {activeStage === "GROUP" && groups.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowStandings((v) => !v)}
              className="text-xs font-semibold text-[#2B468B]"
            >
              {showStandings ? "Sembunyikan Klasemen" : "Lihat Klasemen"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {hasGroupSection && activeStage === "GROUP" ? (
        <div className="space-y-6">
          {showStandings && groups.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {groups.map((grp) => (
                <TournamentStandingsView
                  key={grp.id}
                  title={`${grp.name}${grp.categoryName ? ` — ${grp.categoryName}` : ""}`}
                  standings={groupStandings[grp.id] ?? []}
                  highlightTopN={getHighlightTopN(grp.categoryId)}
                  compact
                />
              ))}
            </div>
          ) : null}

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#2B2F36]">
                Laga Fase Grup Siap Dinilai ({playableGroupMatches.length})
              </h2>
            </div>

            {playableGroupMatches.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  Tidak ada laga fase grup yang menunggu skor saat ini.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {playableGroupMatches.map((match) => {
                  const teamA = match.participantAId
                    ? participantMap.get(match.participantAId)
                    : null;
                  const teamB = match.participantBId
                    ? participantMap.get(match.participantBId)
                    : null;
                  const cur = scores[match.id] ?? { a: 0, b: 0 };
                  const matchFeedback =
                    feedback?.matchId === match.id ? feedback : null;
                  const isDrawScore = cur.a === cur.b;

                  return (
                    <Card
                      key={match.id}
                      className={
                        match.status === "LIVE"
                          ? "border-[#D6000D] bg-white ring-1 ring-[#D6000D]/20"
                          : "bg-white"
                      }
                    >
                      <CardHeader className="pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline">{match.categoryName}</Badge>
                            {match.groupName ? (
                              <Badge
                                variant="secondary"
                                className="bg-[#2B468B]/10 text-[#2B468B]"
                              >
                                {match.groupName}
                              </Badge>
                            ) : null}
                          </div>
                          {match.status === "LIVE" ? (
                            <Badge className="gap-1.5 bg-[#D6000D] text-white">
                              <span className="size-1.5 rounded-full bg-white" />
                              LIVE
                            </Badge>
                          ) : (
                            <Badge variant="secondary">Menunggu</Badge>
                          )}
                        </div>
                        <CardTitle className="mt-1 text-base">
                          Pekan / Ronde {match.round} — Laga #{match.matchOrder}
                        </CardTitle>
                      </CardHeader>

                      <CardContent className="space-y-4">
                        {/* Tim A */}
                        <div className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#2B2F36]">
                              {teamA?.name ?? "TBD"}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {teamA?.code}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-11 bg-white"
                              aria-label="Kurangi skor tim A"
                              onClick={() => adjustScore(match.id, "a", -1)}
                              disabled={isPending || cur.a <= 0}
                            >
                              <Minus className="size-5" />
                            </Button>
                            <span className="min-w-10 text-center font-mono text-2xl font-extrabold tabular-nums text-[#2B2F36]">
                              {cur.a}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-11 bg-white"
                              aria-label="Tambah skor tim A"
                              onClick={() => adjustScore(match.id, "a", 1)}
                              disabled={isPending}
                            >
                              <Plus className="size-5" />
                            </Button>
                          </div>
                        </div>

                        {/* Tim B */}
                        <div className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#2B2F36]">
                              {teamB?.name ?? "TBD"}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {teamB?.code}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-11 bg-white"
                              aria-label="Kurangi skor tim B"
                              onClick={() => adjustScore(match.id, "b", -1)}
                              disabled={isPending || cur.b <= 0}
                            >
                              <Minus className="size-5" />
                            </Button>
                            <span className="min-w-10 text-center font-mono text-2xl font-extrabold tabular-nums text-[#2B2F36]">
                              {cur.b}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-11 bg-white"
                              aria-label="Tambah skor tim B"
                              onClick={() => adjustScore(match.id, "b", 1)}
                              disabled={isPending}
                            >
                              <Plus className="size-5" />
                            </Button>
                          </div>
                        </div>

                        {matchFeedback ? (
                          <p
                            role={
                              matchFeedback.type === "error"
                                ? "alert"
                                : "status"
                            }
                            className={
                              matchFeedback.type === "error"
                                ? "rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
                                : "rounded-md bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700"
                            }
                          >
                            {matchFeedback.text}
                          </p>
                        ) : null}

                        <div className="grid gap-2 sm:grid-cols-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-full gap-1.5"
                            onClick={() => handleSaveGroupScore(match.id)}
                            disabled={isPending}
                          >
                            <Save className="size-4" />
                            Simpan Skor (LIVE)
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            className="h-10 w-full gap-1.5 bg-[#2B468B] text-xs font-semibold text-white hover:bg-[#233A73]"
                            onClick={() => handleRequestGroupFinish(match)}
                            disabled={isPending}
                          >
                            <CheckCircle2 className="size-4" />
                            {isDrawScore
                              ? `Selesai — Seri (${cur.a}–${cur.b})`
                              : `Selesai (${cur.a}–${cur.b})`}
                          </Button>
                        </div>

                        <p className="text-center text-[11px] text-muted-foreground">
                          Fase grup memperbolehkan hasil seri ({cur.a}–{cur.b}).
                          Poin klasemen dihitung otomatis saat laga selesai.
                        </p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {finishedGroupMatches.length > 0 ? (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#2B2F36]">
                Laga Fase Grup Selesai ({finishedGroupMatches.length})
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {finishedGroupMatches.map((match) => {
                  const teamA = match.participantAId
                    ? participantMap.get(match.participantAId)
                    : null;
                  const teamB = match.participantBId
                    ? participantMap.get(match.participantBId)
                    : null;
                  const isDrawResult =
                    match.isDraw ||
                    (match.scoreA !== null &&
                      match.scoreB !== null &&
                      match.scoreA === match.scoreB);
                  const winnerName =
                    !isDrawResult && match.winnerId
                      ? (participantMap.get(match.winnerId)?.name ?? "—")
                      : null;

                  return (
                    <Card key={match.id} className="bg-[#F8FAFC]">
                      <CardHeader className="py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline">{match.categoryName}</Badge>
                            {match.groupName ? (
                              <Badge
                                variant="secondary"
                                className="bg-[#2B468B]/10 text-[#2B468B]"
                              >
                                {match.groupName}
                              </Badge>
                            ) : null}
                          </div>
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="size-3.5" />
                            Selesai
                          </span>
                        </div>
                        <CardDescription className="mt-1 text-xs font-medium text-[#2B2F36]">
                          {teamA?.name ?? "—"} ({match.scoreA ?? "—"}) vs{" "}
                          {teamB?.name ?? "—"} ({match.scoreB ?? "—"})
                        </CardDescription>
                        <p className="text-xs text-muted-foreground">
                          {isDrawResult ? (
                            <span className="font-semibold text-amber-700">
                              Hasil: Seri
                            </span>
                          ) : (
                            <>
                              Pemenang:{" "}
                              <strong className="text-[#2B468B]">
                                {winnerName ?? "—"}
                              </strong>
                            </>
                          )}
                        </p>
                      </CardHeader>
                    </Card>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {!hasGroupSection || activeStage === "KNOCKOUT" ? (
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#2B2F36]">
                Pertandingan Siap Dinilai ({playableMatches.length})
              </h2>
            </div>

        {playableMatches.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Tidak ada pertandingan aktif yang menunggu skor saat ini.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {playableMatches.map((match) => {
              const teamA = match.participantAId
                ? participantMap.get(match.participantAId)
                : null;
              const teamB = match.participantBId
                ? participantMap.get(match.participantBId)
                : null;
              const cur = scores[match.id] ?? { a: 0, b: 0 };
              const matchFeedback =
                feedback?.matchId === match.id ? feedback : null;

              return (
                <Card
                  key={match.id}
                  className={
                    match.status === "LIVE"
                      ? "border-[#D6000D] bg-white ring-1 ring-[#D6000D]/20"
                      : "bg-white"
                  }
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline">{match.categoryName}</Badge>
                      {match.status === "LIVE" ? (
                        <Badge className="gap-1.5 bg-[#D6000D] text-white">
                          <span className="size-1.5 rounded-full bg-white" />
                          LIVE
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Menunggu</Badge>
                      )}
                    </div>
                    <CardTitle className="mt-1 text-base">
                      {getRoundLabel(match.round, match.totalRounds)} — Laga #
                      {match.matchOrder}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {/* Tim A */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#2B2F36]">
                          {teamA?.name ?? "TBD"}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {teamA?.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-11 bg-white"
                          aria-label="Kurangi skor tim A"
                          onClick={() => adjustScore(match.id, "a", -1)}
                          disabled={isPending || cur.a <= 0}
                        >
                          <Minus className="size-5" />
                        </Button>
                        <span className="min-w-10 text-center font-mono text-2xl font-extrabold tabular-nums text-[#2B2F36]">
                          {cur.a}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-11 bg-white"
                          aria-label="Tambah skor tim A"
                          onClick={() => adjustScore(match.id, "a", 1)}
                          disabled={isPending}
                        >
                          <Plus className="size-5" />
                        </Button>
                      </div>
                    </div>

                    {/* Tim B */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#2B2F36]">
                          {teamB?.name ?? "TBD"}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {teamB?.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-11 bg-white"
                          aria-label="Kurangi skor tim B"
                          onClick={() => adjustScore(match.id, "b", -1)}
                          disabled={isPending || cur.b <= 0}
                        >
                          <Minus className="size-5" />
                        </Button>
                        <span className="min-w-10 text-center font-mono text-2xl font-extrabold tabular-nums text-[#2B2F36]">
                          {cur.b}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-11 bg-white"
                          aria-label="Tambah skor tim B"
                          onClick={() => adjustScore(match.id, "b", 1)}
                          disabled={isPending}
                        >
                          <Plus className="size-5" />
                        </Button>
                      </div>
                    </div>

                    {matchFeedback ? (
                      <p
                        role={matchFeedback.type === "error" ? "alert" : "status"}
                        className={
                          matchFeedback.type === "error"
                            ? "rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
                            : "rounded-md bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700"
                        }
                      >
                        {matchFeedback.text}
                      </p>
                    ) : null}

                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 w-full gap-1.5"
                      onClick={() => handleSaveScore(match.id)}
                      disabled={isPending}
                    >
                      <Save className="size-4" />
                      Simpan Skor (LIVE)
                    </Button>

                    {(() => {
                      const autoWinner =
                        cur.a > cur.b
                          ? teamA
                          : cur.b > cur.a
                            ? teamB
                            : null;

                      if (!autoWinner) {
                        return (
                          <div className="space-y-1.5">
                            <Button
                              type="button"
                              size="sm"
                              className="h-10 w-full gap-1.5"
                              disabled
                            >
                              <Trophy className="size-3.5" />
                              Menunggu Skor Berbeda (Seri)
                            </Button>
                            <p className="text-center text-[11px] text-amber-700">
                              Skor masih seri ({cur.a}–{cur.b}) — ubah skor agar
                              sistem menentukan pemenang secara otomatis.
                            </p>
                          </div>
                        );
                      }

                      return (
                        <Button
                          type="button"
                          size="sm"
                          className="h-10 w-full gap-1.5 bg-[#2B468B] text-xs font-semibold text-white hover:bg-[#233A73]"
                          onClick={() => handleFinish(match, autoWinner.id)}
                          disabled={isPending}
                        >
                          <Trophy className="size-3.5" />
                          Selesaikan &amp; Menangkan {autoWinner.name} ({cur.a}–
                          {cur.b})
                        </Button>
                      );
                    })()}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {finishedMatches.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-[#2B2F36]">
            Pertandingan Selesai ({finishedMatches.length})
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {finishedMatches.map((match) => {
              const teamA = match.participantAId
                ? participantMap.get(match.participantAId)
                : null;
              const teamB = match.participantBId
                ? participantMap.get(match.participantBId)
                : null;
              const winnerName = match.winnerId
                ? (participantMap.get(match.winnerId)?.name ?? "—")
                : "—";

              return (
                <Card key={match.id} className="bg-[#F8FAFC]">
                  <CardHeader className="py-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <Badge variant="outline">{match.categoryName}</Badge>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="size-3.5" />
                        Selesai
                      </span>
                    </div>
                    <CardDescription className="mt-1 text-xs font-medium text-[#2B2F36]">
                      {teamA?.name ?? "BYE"} ({match.scoreA ?? "—"}) vs{" "}
                      {teamB?.name ?? "BYE"} ({match.scoreB ?? "—"})
                    </CardDescription>
                    <p className="text-xs text-muted-foreground">
                      Pemenang:{" "}
                      <strong className="text-[#2B468B]">{winnerName}</strong>
                    </p>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={pendingGroupFinish !== null}
        onOpenChange={(open) => {
          if (!open) setPendingGroupFinish(null);
        }}
        title="Selesaikan Laga Fase Grup?"
        description={
          <>
            Simpan hasil akhir <strong>{pendingGroupFinish?.summaryText}</strong>
            ? Klasemen grup akan langsung diperbarui otomatis.
          </>
        }
        confirmLabel="Ya, Selesaikan Laga"
        loading={isPending}
        onConfirm={confirmGroupFinish}
      />

      <ConfirmDialog
        open={pendingWinner !== null}
        onOpenChange={(open) => {
          if (!open) setPendingWinner(null);
        }}
        title="Tetapkan Pemenang?"
        description={
          <>
            Tetapkan <strong>{pendingWinner?.winnerName}</strong> sebagai
            pemenang? Tim akan langsung maju ke babak berikutnya pada bagan
            turnamen.
          </>
        }
        confirmLabel="Ya, Tetapkan Pemenang"
        loading={isPending}
        onConfirm={confirmFinish}
      />
    </div>
  );
}
