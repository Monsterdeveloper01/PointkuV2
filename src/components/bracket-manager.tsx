"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  GitFork,
  GripHorizontal,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  Trophy,
} from "lucide-react";
import {
  finishBracketMatchAsOwnerAction,
  generateBracketAction,
  generateCustomSlotsBracketAction,
  resetBracketAction,
  updateBracketMatchScoreAsOwnerAction,
} from "@/app/events/[id]/bracket/actions";
import { BracketDragBuilder } from "@/components/bracket-drag-builder";
import { BracketTree } from "@/components/bracket-tree";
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
import { Input } from "@/components/ui/input";
import { getRoundLabel } from "@/modules/bracket/generate";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import type {
  BracketMatchView,
  BracketParticipantLite,
  BracketSeedMode,
} from "@/modules/bracket/types";

export interface BracketCategoryTab {
  id: string;
  name: string;
  participantCount: number;
  matchCount: number;
}

export function BracketManager({
  eventId,
  categories,
  activeCategoryId,
  participants,
  matches,
}: {
  eventId: string;
  categories: BracketCategoryTab[];
  activeCategoryId: string;
  participants: BracketParticipantLite[];
  matches: BracketMatchView[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showBuilder, setShowBuilder] = useState(
    matches.length === 0 && participants.length >= 2
  );
  const [pendingAction, setPendingAction] = useState<
    | { kind: "quick"; mode: Exclude<BracketSeedMode, "CUSTOM"> }
    | { kind: "custom"; slots: (string | null)[] }
    | { kind: "reset" }
    | null
  >(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const activeCategory = categories.find((c) => c.id === activeCategoryId);
  const hasBracket = matches.length > 0;
  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const totalRounds =
    matches.length > 0 ? Math.max(...matches.map((m) => m.round)) : 1;
  const playableMatches = matches.filter(
    (m) => Boolean(m.participantAId) && Boolean(m.participantBId)
  );
  const placements = deriveBracketPlacements(matches, participants);

  const [scoreDrafts, setScoreDrafts] = useState<
    Record<string, { a: string; b: string }>
  >({});

  function getMatchScoreDraft(m: BracketMatchView) {
    return (
      scoreDrafts[m.id] ?? {
        a: String(m.scoreA ?? 0),
        b: String(m.scoreB ?? 0),
      }
    );
  }

  function setMatchScoreDraft(
    m: BracketMatchView,
    side: "a" | "b",
    value: string
  ) {
    const cur = getMatchScoreDraft(m);
    setScoreDrafts((prev) => ({
      ...prev,
      [m.id]: { ...cur, [side]: value },
    }));
  }

  function adjustMatchScore(m: BracketMatchView, side: "a" | "b", delta: number) {
    const cur = getMatchScoreDraft(m);
    const num = Math.max(0, Math.min(9999, (Number(cur[side]) || 0) + delta));
    setMatchScoreDraft(m, side, String(num));
  }

  function handleSaveLiveScore(m: BracketMatchView) {
    const draft = getMatchScoreDraft(m);
    setMessage(null);
    startTransition(async () => {
      const result = await updateBracketMatchScoreAsOwnerAction(eventId, {
        matchId: m.id,
        scoreA: Number(draft.a) || 0,
        scoreB: Number(draft.b) || 0,
      });
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({ type: "success", text: `Skor Laga #${m.matchOrder} disimpan (LIVE).` });
      router.refresh();
    });
  }

  function handleFinishMatch(m: BracketMatchView, winnerId: string) {
    const draft = getMatchScoreDraft(m);
    const winnerName = participantMap.get(winnerId)?.name ?? "Peserta";
    setMessage(null);
    startTransition(async () => {
      const result = await finishBracketMatchAsOwnerAction(eventId, {
        matchId: m.id,
        scoreA: Number(draft.a) || 0,
        scoreB: Number(draft.b) || 0,
        winnerId,
      });
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `${winnerName} ditetapkan sebagai pemenang Laga #${m.matchOrder} dan otomatis maju ke babak berikutnya.`,
      });
      router.refresh();
    });
  }

  function runQuickGenerate(mode: Exclude<BracketSeedMode, "CUSTOM">) {
    setMessage(null);
    startTransition(async () => {
      const result = await generateBracketAction(eventId, activeCategoryId, mode);
      setPendingAction(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Bagan berhasil dibuat (${result.matchCount} pertandingan).`,
      });
      setShowBuilder(false);
      router.refresh();
    });
  }

  function handleGenerateQuick(mode: Exclude<BracketSeedMode, "CUSTOM">) {
    if (hasBracket) {
      setPendingAction({ kind: "quick", mode });
      return;
    }
    runQuickGenerate(mode);
  }

  function runSaveCustomSlots(slots: (string | null)[]) {
    setMessage(null);
    startTransition(async () => {
      const result = await generateCustomSlotsBracketAction(
        eventId,
        activeCategoryId,
        slots
      );
      setPendingAction(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Bagan kustom tersimpan (${result.matchCount} pertandingan${result.byeCount > 0 ? `, ${result.byeCount} BYE otomatis` : ""}).`,
      });
      setShowBuilder(false);
      router.refresh();
    });
  }

  function handleSaveCustomSlots(slots: (string | null)[]) {
    if (hasBracket) {
      setPendingAction({ kind: "custom", slots });
      return;
    }
    runSaveCustomSlots(slots);
  }

  function handleReset() {
    setPendingAction({ kind: "reset" });
  }

  function executeReset() {
    setMessage(null);
    startTransition(async () => {
      const result = await resetBracketAction(eventId, activeCategoryId);
      setPendingAction(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({ type: "success", text: "Bagan berhasil direset." });
      setShowBuilder(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card className="bg-white">
        <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
            <CardDescription>
              Setiap jenjang memiliki bagan turnamen sistem gugur terpisah.
            </CardDescription>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="gap-1.5 self-start text-xs sm:self-auto"
          >
            <Link href={`/events/${eventId}/categories`}>
              <Pencil className="size-3.5" />
              Edit Format Rubrikasi / Bracket
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const isActive = cat.id === activeCategoryId;
            return (
              <Button
                key={cat.id}
                asChild
                size="sm"
                variant={isActive ? "default" : "outline"}
                className="gap-1.5"
              >
                <Link href={`/events/${eventId}/bracket?categoryId=${cat.id}`}>
                  {cat.name}
                  <Badge
                    variant={isActive ? "secondary" : "outline"}
                    className="text-[10px]"
                  >
                    {cat.participantCount} tim
                  </Badge>
                </Link>
              </Button>
            );
          })}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <GitFork className="size-4 text-[#2B468B]" />
              Susun Bagan — {activeCategory?.name}
            </CardTitle>
            <CardDescription>
              {participants.length} peserta terdaftar. Tarik peserta langsung ke
              slot bagan, atau gunakan tombol cepat Urut Kode / Acak.
            </CardDescription>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="gap-1.5 self-start sm:self-auto"
          >
            <Link
              href={`/events/${eventId}/bracket/view?categoryId=${activeCategoryId}`}
              target="_blank"
              rel="noreferrer"
            >
              Tampilan Publik
              <ExternalLink className="size-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={showBuilder ? "default" : "outline"}
              className="gap-1.5"
              onClick={() => setShowBuilder((prev) => !prev)}
              disabled={isPending || participants.length < 2}
            >
              <GripHorizontal className="size-4" />
              {showBuilder
                ? "Sembunyikan Drag & Drop"
                : "Atur Bagan (Drag & Drop)"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleGenerateQuick("SEEDED")}
              disabled={isPending || participants.length < 2}
            >
              Urut Kode Otomatis
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-1.5"
              onClick={() => handleGenerateQuick("RANDOM")}
              disabled={isPending || participants.length < 2}
            >
              <Shuffle className="size-4" />
              {hasBracket ? "Acak Ulang" : "Acak Otomatis"}
            </Button>
            {hasBracket ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="gap-1.5 text-[#D6000D] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                onClick={handleReset}
                disabled={isPending}
              >
                <RotateCcw className="size-4" />
                Reset Bagan
              </Button>
            ) : null}
          </div>

          {participants.length < 2 ? (
            <p className="rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Tambahkan minimal 2 peserta di jenjang{" "}
              <strong>{activeCategory?.name}</strong> terlebih dahulu.{" "}
              <Link
                href={`/events/${eventId}/participants`}
                className="font-semibold underline"
              >
                Ke menu Peserta
              </Link>
            </p>
          ) : showBuilder ? (
            <BracketDragBuilder
              participants={participants}
              isPending={isPending}
              onConfirm={handleSaveCustomSlots}
            />
          ) : null}

          {message ? (
            <p
              role={message.type === "error" ? "alert" : "status"}
              className={
                message.type === "error"
                  ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700"
              }
            >
              {message.text}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Preview Bagan Turnamen</CardTitle>
          <CardDescription>
            Skor &amp; pemenang dapat diisi langsung di bawah ini atau oleh{" "}
            <strong>Wasit Bracket</strong> melalui halaman{" "}
            <Link href="/juri" className="font-medium text-[#2B468B] underline">
              /juri
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BracketTree matches={matches} participants={participants} />
        </CardContent>
      </Card>

      {playableMatches.length > 0 ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="text-base">
              Input Skor &amp; Tetapkan Pemenang (Operator Meja)
            </CardTitle>
            <CardDescription>
              Setiap pemenang otomatis melaju ke babak berikutnya, sinkron ke
              Mode Proyektor, halaman Juara, dan Berita Acara A4.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {playableMatches.map((m) => {
              const teamA = m.participantAId
                ? participantMap.get(m.participantAId)
                : undefined;
              const teamB = m.participantBId
                ? participantMap.get(m.participantBId)
                : undefined;
              if (!teamA || !teamB) return null;
              const draft = getMatchScoreDraft(m);
              const scoreANum = Number(draft.a) || 0;
              const scoreBNum = Number(draft.b) || 0;
              const aLeads = scoreANum > scoreBNum;
              const bLeads = scoreBNum > scoreANum;
              const isFinished = m.status === "FINISHED";
              const isLive = m.status === "LIVE";

              return (
                <div
                  key={m.id}
                  className={
                    isFinished
                      ? "space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
                      : isLive
                        ? "space-y-3 rounded-xl border border-amber-300 bg-amber-50/40 p-4"
                        : "space-y-3 rounded-xl border bg-[#F8FAFC] p-4"
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#2B468B]">
                      {getRoundLabel(m.round, totalRounds)} &middot; Laga #
                      {m.matchOrder}
                    </span>
                    <Badge
                      variant={
                        isFinished
                          ? "default"
                          : isLive
                            ? "secondary"
                            : "outline"
                      }
                      className={
                        isFinished
                          ? "gap-1 bg-emerald-600 text-[10px] text-white hover:bg-emerald-600"
                          : isLive
                            ? "bg-amber-500 text-[10px] text-white hover:bg-amber-500"
                            : "text-[10px]"
                      }
                    >
                      {isFinished ? (
                        <>
                          <CheckCircle2 className="size-3" />
                          SELESAI
                        </>
                      ) : isLive ? (
                        "LIVE"
                      ) : (
                        "MENUNGGU"
                      )}
                    </Badge>
                  </div>

                  {/* Tim A vs Tim B Controls */}
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="space-y-1.5 text-center">
                      <p className="truncate text-xs font-bold text-[#2B2F36]">
                        {teamA.name}
                      </p>
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          onClick={() => adjustMatchScore(m, "a", -1)}
                          disabled={isPending}
                        >
                          <Minus className="size-3" />
                        </Button>
                        <Input
                          type="number"
                          min="0"
                          max="9999"
                          value={draft.a}
                          onChange={(e) =>
                            setMatchScoreDraft(m, "a", e.target.value)
                          }
                          disabled={isPending}
                          className="h-7 w-12 px-1 text-center font-mono text-sm font-bold tabular-nums"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          onClick={() => adjustMatchScore(m, "a", 1)}
                          disabled={isPending}
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                    </div>

                    <span className="text-xs font-bold text-muted-foreground">
                      VS
                    </span>

                    <div className="space-y-1.5 text-center">
                      <p className="truncate text-xs font-bold text-[#2B2F36]">
                        {teamB.name}
                      </p>
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          onClick={() => adjustMatchScore(m, "b", -1)}
                          disabled={isPending}
                        >
                          <Minus className="size-3" />
                        </Button>
                        <Input
                          type="number"
                          min="0"
                          max="9999"
                          value={draft.b}
                          onChange={(e) =>
                            setMatchScoreDraft(m, "b", e.target.value)
                          }
                          disabled={isPending}
                          className="h-7 w-12 px-1 text-center font-mono text-sm font-bold tabular-nums"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          onClick={() => adjustMatchScore(m, "b", 1)}
                          disabled={isPending}
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => handleSaveLiveScore(m)}
                      disabled={isPending}
                    >
                      Simpan Skor
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        m.winnerId === teamA.id || aLeads ? "default" : "outline"
                      }
                      className={
                        m.winnerId === teamA.id || aLeads
                          ? "h-8 flex-1 truncate bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                          : "h-8 flex-1 truncate text-xs"
                      }
                      onClick={() => handleFinishMatch(m, teamA.id)}
                      disabled={isPending || bLeads}
                      title={
                        bLeads
                          ? `Skor ${teamA.name} lebih rendah dari ${teamB.name}`
                          : `Tetapkan ${teamA.name} sebagai pemenang`
                      }
                    >
                      Menang: {teamA.name}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        m.winnerId === teamB.id || bLeads ? "default" : "outline"
                      }
                      className={
                        m.winnerId === teamB.id || bLeads
                          ? "h-8 flex-1 truncate bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                          : "h-8 flex-1 truncate text-xs"
                      }
                      onClick={() => handleFinishMatch(m, teamB.id)}
                      disabled={isPending || aLeads}
                      title={
                        aLeads
                          ? `Skor ${teamB.name} lebih rendah dari ${teamA.name}`
                          : `Tetapkan ${teamB.name} sebagai pemenang`
                      }
                    >
                      Menang: {teamB.name}
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {placements.hasMatches ? (
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="size-4 text-amber-500" />
              Ringkasan Juara Bracket — {activeCategory?.name}
            </CardTitle>
            <CardDescription>
              Terhubung otomatis ke menu{" "}
              <Link
                href={`/events/${eventId}/awards?categoryId=${activeCategoryId}`}
                className="font-medium text-[#2B468B] underline"
              >
                Juara &amp; Peringkat
              </Link>{" "}
              dan{" "}
              <Link
                href={`/events/${eventId}/reports?categoryId=${activeCategoryId}`}
                className="font-medium text-[#2B468B] underline"
              >
                Berita Acara A4
              </Link>
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-[11px] font-semibold uppercase text-amber-800">
                Juara 1
              </p>
              <p className="mt-1 font-bold text-[#2B2F36]">
                {placements.champion
                  ? `${placements.champion.code} — ${placements.champion.name}`
                  : "Menunggu hasil Final"}
              </p>
            </div>
            <div className="rounded-lg border bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-600">
                Juara 2
              </p>
              <p className="mt-1 font-bold text-[#2B2F36]">
                {placements.runnerUp
                  ? `${placements.runnerUp.code} — ${placements.runnerUp.name}`
                  : "Menunggu hasil Final"}
              </p>
            </div>
            <div className="rounded-lg border bg-[#F8FAFC] p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-600">
                Juara 3 Bersama
              </p>
              <p className="mt-1 text-sm font-semibold text-[#2B2F36]">
                {placements.semifinalists.length > 0
                  ? placements.semifinalists
                      .map((s) => `${s.code} — ${s.name}`)
                      .join(", ")
                  : "Menunggu hasil Semifinal"}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={
          pendingAction?.kind === "reset"
            ? "Reset Bagan Turnamen?"
            : "Buat Ulang Bagan Turnamen?"
        }
        description={
          pendingAction?.kind === "reset" ? (
            <>
              Seluruh bagan dan skor pertandingan pada jenjang{" "}
              <strong>{activeCategory?.name}</strong> akan dihapus permanen.
            </>
          ) : (
            <>
              Bagan <strong>{activeCategory?.name}</strong> sudah ada. Membuat
              ulang akan mereset seluruh skor pertandingan pada jenjang ini.
            </>
          )
        }
        confirmLabel={
          pendingAction?.kind === "reset" ? "Ya, Reset Bagan" : "Ya, Buat Ulang"
        }
        destructive
        loading={isPending}
        onConfirm={() => {
          if (!pendingAction) return;
          if (pendingAction.kind === "reset") {
            executeReset();
          } else if (pendingAction.kind === "quick") {
            runQuickGenerate(pendingAction.mode);
          } else {
            runSaveCustomSlots(pendingAction.slots);
          }
        }}
      />
    </div>
  );
}
