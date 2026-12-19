"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitFork,
  GripVertical,
  RotateCcw,
  Shuffle,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { validateBracketSlots } from "@/modules/bracket/generate";
import type { BracketParticipantLite } from "@/modules/bracket/types";

const SCALE_OPTIONS = [2, 4, 8, 16, 32] as const;

function minPowerOfTwo(n: number): number {
  const safe = Math.max(2, n);
  return 1 << Math.ceil(Math.log2(safe));
}

export function BracketDragBuilder({
  participants,
  isPending,
  onConfirm,
}: {
  participants: BracketParticipantLite[];
  isPending: boolean;
  onConfirm: (slots: (string | null)[]) => void;
}) {
  const minScale = minPowerOfTwo(participants.length);
  const availableScales = SCALE_OPTIONS.filter(
    (s) => s >= minScale && s <= Math.max(minScale * 2, 16)
  );

  const [scale, setScale] = useState<number>(minScale);
  const [slots, setSlots] = useState<(string | null)[]>(() =>
    Array.from({ length: minScale }, () => null)
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const placedIds = new Set(slots.filter((id): id is string => Boolean(id)));
  const unplaced = participants.filter((p) => !placedIds.has(p.id));

  const validation = validateBracketSlots(
    slots,
    participants.map((p) => p.id)
  );

  function changeScale(nextScale: number) {
    if (nextScale < minScale) {
      setInlineError(
        `Tidak bisa memperkecil skala ke ${nextScale} slot karena ada ${participants.length} peserta.`
      );
      return;
    }
    setInlineError(null);
    setScale(nextScale);
    setSlots((prev) => {
      if (nextScale >= prev.length) {
        return [
          ...prev,
          ...Array.from({ length: nextScale - prev.length }, () => null),
        ];
      }
      // Shrink carefully: preserve placed teams by compacting into smaller array
      const compact = prev.filter((id): id is string => Boolean(id));
      return Array.from(
        { length: nextScale },
        (_, i) => compact[i] ?? null
      );
    });
  }

  function placeParticipantInSlot(participantId: string, targetSlot: number) {
    setInlineError(null);
    setSlots((prev) => {
      const next = [...prev];
      const existingSlotIdx = next.indexOf(participantId);
      const occupant = next[targetSlot];

      if (existingSlotIdx === targetSlot) return prev;

      if (existingSlotIdx !== -1) {
        // Swap positions so no participant is ever duplicated
        next[existingSlotIdx] = occupant;
        next[targetSlot] = participantId;
      } else {
        next[targetSlot] = participantId;
      }
      return next;
    });
    setSelectedId(null);
    setDraggingId(null);
    setHoverSlot(null);
  }

  function clearSlot(slotIndex: number) {
    setInlineError(null);
    setSlots((prev) => prev.map((v, i) => (i === slotIndex ? null : v)));
  }

  function autoFillSequential() {
    setInlineError(null);
    const byeCount = scale - participants.length;
    const next: (string | null)[] = Array.from({ length: scale }, () => null);
    let cursor = 0;

    for (let i = 0; i < scale / 2; i++) {
      if (i < byeCount) {
        next[i * 2] = participants[cursor++]?.id ?? null;
        next[i * 2 + 1] = null;
      } else {
        next[i * 2] = participants[cursor++]?.id ?? null;
        next[i * 2 + 1] = participants[cursor++]?.id ?? null;
      }
    }
    setSlots(next);
    setSelectedId(null);
  }

  function autoFillRandom() {
    setInlineError(null);
    const shuffled = [...participants];
    const rand = new Uint32Array(shuffled.length);
    window.crypto.getRandomValues(rand);
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = rand[i] % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const byeCount = scale - shuffled.length;
    const next: (string | null)[] = Array.from({ length: scale }, () => null);
    let cursor = 0;

    for (let i = 0; i < scale / 2; i++) {
      if (i < byeCount) {
        next[i * 2] = shuffled[cursor++]?.id ?? null;
        next[i * 2 + 1] = null;
      } else {
        next[i * 2] = shuffled[cursor++]?.id ?? null;
        next[i * 2 + 1] = shuffled[cursor++]?.id ?? null;
      }
    }
    setSlots(next);
    setSelectedId(null);
  }

  function clearAll() {
    setInlineError(null);
    setSlots(Array.from({ length: scale }, () => null));
    setSelectedId(null);
  }

  function handleSaveClick() {
    if (!validation.ok) {
      setInlineError(validation.errors[0] ?? "Susunan bagan belum valid.");
      return;
    }
    setInlineError(null);
    onConfirm(slots);
  }

  const matchPairs: { matchNumber: number; slotA: number; slotB: number }[] = [];
  for (let i = 0; i < scale; i += 2) {
    matchPairs.push({
      matchNumber: i / 2 + 1,
      slotA: i,
      slotB: i + 1,
    });
  }

  return (
    <div className="space-y-4 rounded-xl border bg-[#F8FAFC] p-4">
      {/* Toolbar: Skala & Auto-isi */}
      <div className="flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#2B2F36]">
            Skala Bagan:
          </span>
          <div className="inline-flex rounded-lg border bg-white p-0.5">
            {availableScales.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={isPending}
                onClick={() => changeScale(opt)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                  scale === opt
                    ? "bg-[#2B468B] text-white"
                    : "text-muted-foreground hover:text-[#2B2F36]"
                )}
              >
                {opt} Slot
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 bg-white text-xs"
            onClick={autoFillSequential}
            disabled={isPending}
          >
            Isi Otomatis (Urut Kode)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1 bg-white text-xs"
            onClick={autoFillRandom}
            disabled={isPending}
          >
            <Shuffle className="size-3.5" />
            Isi Acak
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs text-muted-foreground"
            onClick={clearAll}
            disabled={isPending}
          >
            <RotateCcw className="size-3.5" />
            Kosongkan
          </Button>
        </div>
      </div>

      {/* Pool Peserta Belum Ditempatkan */}
      <div
        className="space-y-2 rounded-lg border bg-white p-3"
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          const id = e.dataTransfer.getData("text/plain") || draggingId;
          if (!id) return;
          const idx = slots.indexOf(id);
          if (idx !== -1) clearSlot(idx);
          setDraggingId(null);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Daftar Peserta Belum Ditempatkan ({unplaced.length})
          </p>
          <span className="text-[11px] text-muted-foreground">
            Tarik (drag &amp; drop) ke slot bagan, atau klik peserta lalu klik slot.
          </span>
        </div>

        {unplaced.length === 0 ? (
          <p className="flex items-center gap-1.5 py-2 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="size-4" />
            Semua peserta sudah ditempatkan di slot bagan!
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unplaced.map((p) => {
              const isSelected = selectedId === p.id;
              return (
                <div
                  key={p.id}
                  draggable={!isPending}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", p.id);
                    setDraggingId(p.id);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setHoverSlot(null);
                  }}
                  onClick={() =>
                    setSelectedId((prev) => (prev === p.id ? null : p.id))
                  }
                  className={cn(
                    "inline-flex cursor-grab items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors active:cursor-grabbing",
                    isSelected
                      ? "border-[#2B468B] bg-[#EEF2FA] text-[#1E336B] ring-2 ring-[#2B468B]/20"
                      : "bg-[#F8FAFC] text-[#2B2F36] hover:border-[#2B468B]/40"
                  )}
                >
                  <GripVertical className="size-3.5 text-muted-foreground" />
                  <span>{p.name}</span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {p.code}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grid Slot Pertandingan Babak 1 */}
      <div className="grid gap-3 sm:grid-cols-2">
        {matchPairs.map(({ matchNumber, slotA, slotB }) => {
          const teamA = slots[slotA] ? participantMap.get(slots[slotA]!) : null;
          const teamB = slots[slotB] ? participantMap.get(slots[slotB]!) : null;
          const isEmptyMatch = !teamA && !teamB;
          const isByeMatch = (teamA && !teamB) || (!teamA && teamB);

          return (
            <div
              key={matchNumber}
              className={cn(
                "overflow-hidden rounded-xl border bg-white shadow-xs",
                isEmptyMatch
                  ? "border-amber-500/60 ring-1 ring-amber-500/20"
                  : isByeMatch
                    ? "border-[#2B468B]/40"
                    : "border-border"
              )}
            >
              <div className="flex items-center justify-between border-b bg-[#F8FAFC] px-3 py-1.5 text-[11px]">
                <span className="font-bold text-[#2B2F36]">
                  Laga #{matchNumber} (Babak 1)
                </span>
                {isEmptyMatch ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500/40 bg-amber-50 text-[10px] text-amber-800"
                  >
                    Kosong!
                  </Badge>
                ) : isByeMatch ? (
                  <Badge className="bg-[#2B468B] text-[10px] text-white">
                    BYE (Lolos Otomatis)
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    Siap Tanding
                  </Badge>
                )}
              </div>

              <div className="space-y-2 p-2.5">
                {[
                  { index: slotA, label: "Slot A", team: teamA },
                  { index: slotB, label: "Slot B", team: teamB },
                ].map(({ index, label, team }) => {
                  const isHovered = hoverSlot === index;
                  const canTapPlace = selectedId !== null && selectedId !== team?.id;

                  return (
                    <div
                      key={index}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (hoverSlot !== index) setHoverSlot(index);
                      }}
                      onDragLeave={() => {
                        if (hoverSlot === index) setHoverSlot(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const id =
                          e.dataTransfer.getData("text/plain") || draggingId;
                        if (id) placeParticipantInSlot(id, index);
                      }}
                      onClick={() => {
                        if (selectedId) {
                          placeParticipantInSlot(selectedId, index);
                        } else if (team) {
                          setSelectedId(team.id);
                        }
                      }}
                      draggable={Boolean(team) && !isPending}
                      onDragStart={(e) => {
                        if (!team) return;
                        e.dataTransfer.setData("text/plain", team.id);
                        setDraggingId(team.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setHoverSlot(null);
                      }}
                      className={cn(
                        "flex min-h-11 items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs transition-colors",
                        isHovered
                          ? "border-[#2B468B] bg-[#EEF2FA]"
                          : team
                            ? selectedId === team.id
                              ? "cursor-grab border-[#2B468B] border-solid bg-[#EEF2FA] ring-2 ring-[#2B468B]/20"
                              : "cursor-grab border-solid bg-white hover:border-[#2B468B]/40"
                            : canTapPlace
                              ? "cursor-pointer border-[#2B468B]/50 bg-[#EEF2FA]/50 text-[#2B468B]"
                              : "bg-[#F8FAFC] text-muted-foreground"
                      )}
                    >
                      {team ? (
                        <>
                          <div className="flex min-w-0 items-center gap-2">
                            <GripVertical className="size-3.5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#2B2F36]">
                                {team.name}
                              </p>
                              <p className="font-mono text-[10px] text-muted-foreground">
                                {team.code}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearSlot(index);
                            }}
                            aria-label={`Keluarkan ${team.name}`}
                            className="rounded p-1 text-muted-foreground hover:bg-[#FEF2F2] hover:text-[#D6000D]"
                          >
                            <X className="size-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="italic">
                          {canTapPlace
                            ? `Klik untuk taruh di ${label}`
                            : `${label} — tarik peserta ke sini / kosong = BYE`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Proteksi Kesalahan */}
      {inlineError || !validation.ok ? (
        <div
          role="alert"
          className="space-y-1 rounded-lg border border-[#D6000D]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]"
        >
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-4 shrink-0" />
            Belum bisa disimpan — periksa susunan bagan:
          </p>
          <ul className="list-disc space-y-0.5 pl-5">
            {inlineError ? <li>{inlineError}</li> : null}
            {validation.errors
              .filter((e) => e !== inlineError)
              .map((err) => (
                <li key={err}>{err}</li>
              ))}
          </ul>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>
            Susunan bagan valid!{" "}
            {validation.byeCount > 0
              ? `${validation.byeCount} tim mendapat BYE dan otomatis lolos ke Babak 2.`
              : "Semua laga Babak 1 lengkap."}
          </span>
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          onClick={handleSaveClick}
          disabled={isPending || !validation.ok}
          className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
        >
          <GitFork className="size-4" />
          {isPending
            ? "Menyimpan Bagan..."
            : "Simpan & Generate Bagan Ini"}
        </Button>
      </div>
    </div>
  );
}
