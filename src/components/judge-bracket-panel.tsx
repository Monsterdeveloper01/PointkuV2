"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Minus, Plus, Save, Trophy } from "lucide-react";
import {
  finishMatchAction,
  updateMatchScoreAction,
} from "@/app/juri/actions";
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
import type {
  BracketMatchView,
  BracketParticipantLite,
} from "@/modules/bracket/types";

export interface JudgeBracketMatchItem extends BracketMatchView {
  categoryId: string;
  categoryName: string;
  totalRounds: number;
}

export function JudgeBracketPanel({
  matches,
  participants,
}: {
  matches: JudgeBracketMatchItem[];
  participants: BracketParticipantLite[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [scores, setScores] = useState<Record<string, { a: number; b: number }>>(
    () => {
      const init: Record<string, { a: number; b: number }> = {};
      for (const m of matches) {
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

  return (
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
