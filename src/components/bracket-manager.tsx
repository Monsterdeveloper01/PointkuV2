"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  GitFork,
  GripHorizontal,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import {
  generateBracketAction,
  generateCustomSlotsBracketAction,
  resetBracketAction,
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
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
          <CardDescription>
            Setiap jenjang memiliki bagan turnamen sistem gugur terpisah.
          </CardDescription>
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
            Skor &amp; pemenang diisi oleh wasit/juri melalui halaman{" "}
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
