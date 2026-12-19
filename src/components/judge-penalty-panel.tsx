"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, MinusCircle, Plus } from "lucide-react";
import { submitJudgePenaltyAction } from "@/app/juri/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface JudgePenaltyCategory {
  id: string;
  name: string;
}

export interface JudgePenaltyParticipant {
  id: string;
  categoryId: string;
  code: string;
  name: string;
}

export interface JudgePenaltyRule {
  id: string;
  categoryId: string;
  name: string;
  pointsPerUnit: number;
  unitLabel: string;
}

export interface JudgePenaltyLogItem {
  id: string;
  categoryName: string;
  participantCode: string;
  participantName: string;
  label: string;
  qty: number;
  totalDeduction: number;
  note: string | null;
}

export function JudgePenaltyPanel({
  categories,
  participants,
  rules,
  recentLogs,
}: {
  categories: JudgePenaltyCategory[];
  participants: JudgePenaltyParticipant[];
  rules: JudgePenaltyRule[];
  recentLogs: JudgePenaltyLogItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [participantId, setParticipantId] = useState("");
  const [mode, setMode] = useState<"PRESET" | "MANUAL">("PRESET");
  const [ruleId, setRuleId] = useState("");
  const [manualLabel, setManualLabel] = useState("");
  const [manualPoints, setManualPoints] = useState("10");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const catParticipants = useMemo(
    () => participants.filter((p) => p.categoryId === categoryId),
    [participants, categoryId]
  );

  const catRules = useMemo(
    () => rules.filter((r) => r.categoryId === categoryId),
    [rules, categoryId]
  );

  const effectiveParticipantId =
    participantId && catParticipants.some((p) => p.id === participantId)
      ? participantId
      : (catParticipants[0]?.id ?? "");

  const effectiveRuleId =
    ruleId && catRules.some((r) => r.id === ruleId)
      ? ruleId
      : (catRules[0]?.id ?? "");

  const effectiveMode =
    catRules.length === 0 && mode === "PRESET" ? "MANUAL" : mode;

  const selectedRule = catRules.find((r) => r.id === effectiveRuleId);

  const previewTotal = useMemo(() => {
    const unit =
      effectiveMode === "PRESET"
        ? (selectedRule?.pointsPerUnit ?? 0)
        : Number(manualPoints) || 0;
    return Math.round(Math.max(0, unit) * Math.max(1, qty) * 100) / 100;
  }, [effectiveMode, selectedRule, manualPoints, qty]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    if (!categoryId || !effectiveParticipantId) {
      setMessage({ type: "error", text: "Pilih jenjang dan peserta." });
      return;
    }

    startTransition(async () => {
      const result = await submitJudgePenaltyAction({
        categoryId,
        participantId: effectiveParticipantId,
        ruleId: effectiveMode === "PRESET" ? effectiveRuleId : null,
        label: effectiveMode === "MANUAL" ? manualLabel : undefined,
        pointsPerUnit: effectiveMode === "MANUAL" ? manualPoints : undefined,
        qty,
        note,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setQty(1);
      setNote("");
      if (effectiveMode === "MANUAL") setManualLabel("");
      setMessage({
        type: "success",
        text: `Penalti −${result.totalDeduction} berhasil disimpan.`,
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MinusCircle className="size-5 text-[#D6000D]" />
            Input Pengurangan Nilai (Penalti)
          </CardTitle>
          <CardDescription>
            Pilih peserta dan pelanggaran. Nilai akhir peserta otomatis dikurangi
            tanpa mengganggu rata-rata skor juri.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Jenjang */}
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const isActive = cat.id === categoryId;
                return (
                  <Button
                    key={cat.id}
                    type="button"
                    size="sm"
                    variant={isActive ? "default" : "outline"}
                    className={
                      isActive
                        ? "bg-[#2B468B] text-white hover:bg-[#233A73]"
                        : ""
                    }
                    onClick={() => {
                      setCategoryId(cat.id);
                      setParticipantId("");
                      setRuleId("");
                      setMessage(null);
                    }}
                  >
                    {cat.name}
                  </Button>
                );
              })}
            </div>

            {/* Peserta */}
            <div className="space-y-1.5">
              <Label htmlFor="j-pen-participant">Peserta</Label>
              <select
                id="j-pen-participant"
                value={effectiveParticipantId}
                onChange={(e) => setParticipantId(e.target.value)}
                disabled={isPending || catParticipants.length === 0}
                className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none"
              >
                {catParticipants.length === 0 ? (
                  <option value="">Belum ada peserta di jenjang ini</option>
                ) : (
                  catParticipants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Mode */}
            <div className="inline-flex rounded-lg border bg-[#F8FAFC] p-1">
              <Button
                type="button"
                size="sm"
                variant={effectiveMode === "PRESET" ? "default" : "ghost"}
                className="h-8 px-3 text-xs"
                onClick={() => setMode("PRESET")}
                disabled={catRules.length === 0}
              >
                Preset Pelanggaran
              </Button>
              <Button
                type="button"
                size="sm"
                variant={effectiveMode === "MANUAL" ? "default" : "ghost"}
                className="h-8 px-3 text-xs"
                onClick={() => setMode("MANUAL")}
              >
                Input Manual
              </Button>
            </div>

            {effectiveMode === "PRESET" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {catRules.map((rule) => {
                  const selected = rule.id === effectiveRuleId;
                  return (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => setRuleId(rule.id)}
                      className={
                        selected
                          ? "flex items-center justify-between gap-2 rounded-xl border-2 border-[#D6000D] bg-red-50/70 p-3 text-left"
                          : "flex items-center justify-between gap-2 rounded-xl border bg-white p-3 text-left hover:bg-muted/40"
                      }
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#2B2F36]">
                          {rule.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          per {rule.unitLabel}
                        </p>
                      </div>
                      <Badge className="shrink-0 bg-[#D6000D] text-white tabular-nums hover:bg-[#D6000D]">
                        −{rule.pointsPerUnit}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <div className="space-y-1.5">
                  <Label htmlFor="j-pen-label">Nama Pelanggaran</Label>
                  <Input
                    id="j-pen-label"
                    placeholder="Contoh: Melewati batas waktu"
                    value={manualLabel}
                    onChange={(e) => setManualLabel(e.target.value)}
                    disabled={isPending}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="j-pen-points">Poin Potongan</Label>
                  <Input
                    id="j-pen-points"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    max="10000"
                    value={manualPoints}
                    onChange={(e) => setManualPoints(e.target.value)}
                    disabled={isPending}
                    required
                  />
                </div>
              </div>
            )}

            {/* Qty + Preview */}
            <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
              <div className="space-y-1.5">
                <Label>Jumlah Kejadian</Label>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    disabled={isPending || qty <= 1}
                  >
                    <Minus className="size-5" />
                  </Button>
                  <span className="min-w-8 text-center text-2xl font-bold tabular-nums">
                    {qty}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    onClick={() => setQty((prev) => Math.min(999, prev + 1))}
                    disabled={isPending}
                  >
                    <Plus className="size-5" />
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-right">
                <p className="text-[11px] font-medium text-[#D6000D]">
                  Total Potongan
                </p>
                <p className="text-2xl font-bold tabular-nums text-[#D6000D]">
                  −{previewTotal}
                </p>
              </div>
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <Label htmlFor="j-pen-note">
                Catatan{" "}
                {effectiveMode === "MANUAL" ? (
                  <span className="text-[#D6000D]">* (wajib)</span>
                ) : (
                  <span className="text-muted-foreground">(opsional)</span>
                )}
              </Label>
              <Textarea
                id="j-pen-note"
                rows={2}
                maxLength={400}
                placeholder="Catatan singkat kejadian..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={isPending}
                required={effectiveMode === "MANUAL"}
              />
            </div>

            {message ? (
              <p
                role={message.type === "error" ? "alert" : "status"}
                className={
                  message.type === "error"
                    ? "rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    : "rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700"
                }
              >
                {message.text}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="w-full gap-2 bg-[#D6000D] text-white hover:bg-[#B5000B]"
              disabled={isPending || !effectiveParticipantId}
            >
              <MinusCircle className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan Penalti"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {recentLogs.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Riwayat Penalti yang Anda Catat
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-lg border bg-[#F8FAFC] p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2B2F36]">
                    {log.participantCode} — {log.participantName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {log.categoryName} &middot; {log.label} (×{log.qty})
                  </p>
                  {log.note ? (
                    <p className="mt-0.5 text-xs italic text-muted-foreground">
                      “{log.note}”
                    </p>
                  ) : null}
                </div>
                <Badge className="shrink-0 bg-[#D6000D] text-white tabular-nums hover:bg-[#D6000D]">
                  −{log.totalDeduction}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
