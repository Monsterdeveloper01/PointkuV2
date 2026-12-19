"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Minus,
  MinusCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  addPenaltyLogAction,
  addPenaltyRuleAction,
  copyPenaltyRulesToCategoriesAction,
  deletePenaltyLogAction,
  deletePenaltyRuleAction,
  updatePenaltyRuleAction,
} from "@/app/events/[id]/penalties/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface PenaltyCategoryOption {
  id: string;
  name: string;
}

export interface PenaltyParticipantOption {
  id: string;
  categoryId: string;
  code: string;
  name: string;
}

export interface PenaltyRuleRow {
  id: string;
  categoryId: string;
  name: string;
  pointsPerUnit: number;
  unitLabel: string;
}

export interface PenaltyLogRow {
  id: string;
  categoryId: string;
  categoryName: string;
  participantId: string;
  participantCode: string;
  participantName: string;
  label: string;
  pointsPerUnit: number;
  qty: number;
  totalDeduction: number;
  note: string | null;
  recordedBy: string;
  createdAt: string;
}

export function PenaltyManager({
  eventId,
  categories,
  participants,
  rules,
  logs,
}: {
  eventId: string;
  categories: PenaltyCategoryOption[];
  participants: PenaltyParticipantOption[];
  rules: PenaltyRuleRow[];
  logs: PenaltyLogRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    categories[0]?.id ?? ""
  );

  // Rule form state
  const [ruleName, setRuleName] = useState("");
  const [rulePoints, setRulePoints] = useState("10");
  const [ruleUnit, setRuleUnit] = useState("kejadian");
  const [ruleMessage, setRuleMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Edit rule dialog
  const [editingRule, setEditingRule] = useState<PenaltyRuleRow | null>(null);
  const [editRuleName, setEditRuleName] = useState("");
  const [editRulePoints, setEditRulePoints] = useState("");
  const [editRuleUnit, setEditRuleUnit] = useState("kejadian");

  // Input penalty log state
  const [logMode, setLogMode] = useState<"PRESET" | "MANUAL">("PRESET");
  const [selectedParticipantId, setSelectedParticipantId] = useState("");
  const [selectedRuleId, setSelectedRuleId] = useState("");
  const [manualLabel, setManualLabel] = useState("");
  const [manualPoints, setManualPoints] = useState("10");
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [logMessage, setLogMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // History filter
  const [filterParticipantId, setFilterParticipantId] = useState<string>("ALL");

  // Confirm delete dialog
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: "rule" | "log";
    id: string;
    label: string;
  } | null>(null);

  // Copy presets dialog
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyTargetIds, setCopyTargetIds] = useState<string[]>([]);
  const otherCategories = categories.filter((c) => c.id !== activeCategoryId);

  const activeCategoryName =
    categories.find((c) => c.id === activeCategoryId)?.name ?? "";

  const categoryParticipants = useMemo(
    () => participants.filter((p) => p.categoryId === activeCategoryId),
    [participants, activeCategoryId]
  );

  const categoryRules = useMemo(
    () => rules.filter((r) => r.categoryId === activeCategoryId),
    [rules, activeCategoryId]
  );

  const filteredLogs = useMemo(() => {
    return logs.filter((l) => {
      if (activeCategoryId && l.categoryId !== activeCategoryId) return false;
      if (
        filterParticipantId !== "ALL" &&
        l.participantId !== filterParticipantId
      ) {
        return false;
      }
      return true;
    });
  }, [logs, activeCategoryId, filterParticipantId]);

  const effectiveParticipantId =
    selectedParticipantId &&
    categoryParticipants.some((p) => p.id === selectedParticipantId)
      ? selectedParticipantId
      : (categoryParticipants[0]?.id ?? "");

  const effectiveRuleId =
    selectedRuleId && categoryRules.some((r) => r.id === selectedRuleId)
      ? selectedRuleId
      : (categoryRules[0]?.id ?? "");

  const selectedRule = categoryRules.find((r) => r.id === effectiveRuleId);

  const previewDeduction = useMemo(() => {
    const unitPts =
      logMode === "PRESET"
        ? (selectedRule?.pointsPerUnit ?? 0)
        : Number(manualPoints) || 0;
    return Math.round(Math.max(0, unitPts) * Math.max(1, qty) * 100) / 100;
  }, [logMode, selectedRule, manualPoints, qty]);

  function switchCategory(catId: string) {
    setActiveCategoryId(catId);
    setSelectedParticipantId("");
    setSelectedRuleId("");
    setFilterParticipantId("ALL");
    setRuleMessage(null);
    setLogMessage(null);
  }

  function handleAddRule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRuleMessage(null);
    startTransition(async () => {
      const result = await addPenaltyRuleAction(eventId, activeCategoryId, {
        name: ruleName,
        pointsPerUnit: rulePoints,
        unitLabel: ruleUnit,
      });
      if (!result.ok) {
        setRuleMessage({ type: "error", text: result.error });
        return;
      }
      setRuleName("");
      setRulePoints("10");
      setRuleUnit("kejadian");
      setRuleMessage({
        type: "success",
        text: "Preset pelanggaran berhasil ditambahkan.",
      });
      router.refresh();
    });
  }

  function openEditRule(rule: PenaltyRuleRow) {
    setEditingRule(rule);
    setEditRuleName(rule.name);
    setEditRulePoints(String(rule.pointsPerUnit));
    setEditRuleUnit(rule.unitLabel);
  }

  function handleUpdateRule(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingRule) return;
    setRuleMessage(null);
    startTransition(async () => {
      const result = await updatePenaltyRuleAction(eventId, editingRule.id, {
        name: editRuleName,
        pointsPerUnit: editRulePoints,
        unitLabel: editRuleUnit,
      });
      if (!result.ok) {
        setRuleMessage({ type: "error", text: result.error });
        return;
      }
      setEditingRule(null);
      setRuleMessage({
        type: "success",
        text: "Preset pelanggaran berhasil diperbarui.",
      });
      router.refresh();
    });
  }

  function handleAddLog(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLogMessage(null);

    if (!effectiveParticipantId) {
      setLogMessage({ type: "error", text: "Pilih peserta terlebih dahulu." });
      return;
    }

    startTransition(async () => {
      const result = await addPenaltyLogAction(eventId, {
        categoryId: activeCategoryId,
        participantId: effectiveParticipantId,
        ruleId: logMode === "PRESET" ? effectiveRuleId : null,
        label: logMode === "MANUAL" ? manualLabel : undefined,
        pointsPerUnit: logMode === "MANUAL" ? manualPoints : undefined,
        qty,
        note,
      });

      if (!result.ok) {
        setLogMessage({ type: "error", text: result.error });
        return;
      }

      setQty(1);
      setNote("");
      if (logMode === "MANUAL") setManualLabel("");
      setLogMessage({
        type: "success",
        text: `Pengurangan -${result.totalDeduction} berhasil dicatat.`,
      });
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);

    startTransition(async () => {
      if (target.kind === "rule") {
        const result = await deletePenaltyRuleAction(eventId, target.id);
        if (!result.ok) {
          setRuleMessage({ type: "error", text: result.error });
          return;
        }
        setRuleMessage({
          type: "success",
          text: `Preset "${target.label}" dihapus.`,
        });
      } else {
        const result = await deletePenaltyLogAction(eventId, target.id);
        if (!result.ok) {
          setLogMessage({ type: "error", text: result.error });
          return;
        }
        setLogMessage({
          type: "success",
          text: `Catatan penalti "${target.label}" dihapus.`,
        });
      }
      router.refresh();
    });
  }

  function openCopyPresetsModal() {
    setCopyTargetIds(otherCategories.map((c) => c.id));
    setCopyModalOpen(true);
  }

  function toggleCopyTarget(catId: string) {
    setCopyTargetIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  function handleConfirmCopyPresets() {
    if (copyTargetIds.length === 0) return;
    setRuleMessage(null);
    startTransition(async () => {
      const result = await copyPenaltyRulesToCategoriesAction(
        eventId,
        activeCategoryId,
        copyTargetIds
      );
      setCopyModalOpen(false);
      if (!result.ok) {
        setRuleMessage({ type: "error", text: result.error });
        return;
      }
      setRuleMessage({
        type: "success",
        text:
          result.copiedCount > 0
            ? `${result.copiedCount} preset pelanggaran disalin ke ${result.targetCount} jenjang lain.`
            : "Semua preset pelanggaran dengan nama yang sama sudah ada di jenjang tujuan.",
      });
      router.refresh();
    });
  }

  if (categories.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Belum ada jenjang/divisi. Buat jenjang terlebih dahulu di menu{" "}
          <strong>Jenjang / Divisi</strong>.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Category Selector */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
          <CardDescription>
            Preset pelanggaran dan catatan pengurangan nilai dipisahkan per
            jenjang.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const catLogCount = logs.filter(
              (l) => l.categoryId === cat.id
            ).length;
            const isActive = cat.id === activeCategoryId;
            return (
              <Button
                key={cat.id}
                type="button"
                size="sm"
                variant={isActive ? "default" : "outline"}
                className={
                  isActive
                    ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                    : "gap-1.5"
                }
                onClick={() => switchCategory(cat.id)}
              >
                {cat.name}
                <Badge
                  variant={isActive ? "secondary" : "outline"}
                  className="text-[10px] tabular-nums"
                >
                  {catLogCount}
                </Badge>
              </Button>
            );
          })}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* A. Master Preset Pelanggaran */}
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle className="text-base">
                  Master Preset Pelanggaran — {activeCategoryName}
                </CardTitle>
                <CardDescription>
                  Atur daftar pelanggaran standar agar panitia &amp; pengawas
                  cukup sekali klik saat lomba.
                </CardDescription>
              </div>
              {otherCategories.length > 0 && categoryRules.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0 gap-1.5 border-[#2B468B]/40 bg-white text-xs text-[#2B468B] hover:bg-[#EEF2FA]"
                  onClick={openCopyPresetsModal}
                  disabled={isPending}
                >
                  <Copy className="size-3.5" />
                  Duplikasi ke Jenjang Lain
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddRule} className="space-y-3 rounded-lg border bg-[#F8FAFC] p-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="rule-name">Nama Pelanggaran</Label>
                <Input
                  id="rule-name"
                  placeholder="Contoh: Melewati garis batas, Atribut jatuh"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rule-points">Potongan per Satuan</Label>
                  <Input
                    id="rule-points"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="10000"
                    value={rulePoints}
                    onChange={(e) => setRulePoints(e.target.value)}
                    disabled={isPending}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-unit">Label Satuan</Label>
                  <Input
                    id="rule-unit"
                    placeholder="kejadian / menit / item"
                    value={ruleUnit}
                    onChange={(e) => setRuleUnit(e.target.value)}
                    disabled={isPending}
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="sm"
                className="w-full gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                disabled={isPending}
              >
                <Plus className="size-4" />
                Tambah Preset
              </Button>
            </form>

            {ruleMessage ? (
              <p
                className={
                  ruleMessage.type === "error"
                    ? "text-xs font-medium text-destructive"
                    : "text-xs font-medium text-emerald-700"
                }
              >
                {ruleMessage.text}
              </p>
            ) : null}

            {categoryRules.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Belum ada preset pelanggaran untuk jenjang{" "}
                <strong>{activeCategoryName}</strong>.
              </p>
            ) : (
              <div className="space-y-2">
                {categoryRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#2B2F36]">
                        {rule.name}
                      </p>
                      <p className="text-xs text-[#D6000D] tabular-nums">
                        −{rule.pointsPerUnit} / {rule.unitLabel}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Edit preset ${rule.name}`}
                        onClick={() => openEditRule(rule)}
                        disabled={isPending}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Hapus preset ${rule.name}`}
                        onClick={() =>
                          setConfirmDelete({
                            kind: "rule",
                            id: rule.id,
                            label: rule.name,
                          })
                        }
                        disabled={isPending}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* B. Input Penalti Peserta */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MinusCircle className="size-4 text-[#D6000D]" />
              Input Pengurangan Nilai
            </CardTitle>
            <CardDescription>
              Data pengurangan disimpan terpisah dari tabel nilai juri agar
              tidak ikut terbagi rata-rata.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddLog} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="penalty-participant">Peserta</Label>
                <select
                  id="penalty-participant"
                  value={effectiveParticipantId}
                  onChange={(e) => setSelectedParticipantId(e.target.value)}
                  disabled={isPending || categoryParticipants.length === 0}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none"
                >
                  {categoryParticipants.length === 0 ? (
                    <option value="">Belum ada peserta di jenjang ini</option>
                  ) : (
                    categoryParticipants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="inline-flex rounded-lg border bg-[#F8FAFC] p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={logMode === "PRESET" ? "default" : "ghost"}
                  className="h-7 px-3 text-xs"
                  onClick={() => setLogMode("PRESET")}
                >
                  Pilih Preset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={logMode === "MANUAL" ? "default" : "ghost"}
                  className="h-7 px-3 text-xs"
                  onClick={() => setLogMode("MANUAL")}
                >
                  Input Manual
                </Button>
              </div>

              {logMode === "PRESET" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="penalty-rule">Jenis Pelanggaran</Label>
                  <select
                    id="penalty-rule"
                    value={effectiveRuleId}
                    onChange={(e) => setSelectedRuleId(e.target.value)}
                    disabled={isPending || categoryRules.length === 0}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none"
                  >
                    {categoryRules.length === 0 ? (
                      <option value="">
                        Belum ada preset (buat di kiri atau pakai Manual)
                      </option>
                    ) : (
                      categoryRules.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} (−{r.pointsPerUnit} / {r.unitLabel})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[1fr_130px]">
                  <div className="space-y-1.5">
                    <Label htmlFor="manual-label">Nama Pelanggaran</Label>
                    <Input
                      id="manual-label"
                      placeholder="Contoh: Telat memasuki arena"
                      value={manualLabel}
                      onChange={(e) => setManualLabel(e.target.value)}
                      disabled={isPending}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="manual-points">Potongan</Label>
                    <Input
                      id="manual-points"
                      type="number"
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

              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1.5">
                  <Label>Jumlah Kejadian (Qty)</Label>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9"
                      onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                      disabled={isPending || qty <= 1}
                    >
                      <Minus className="size-4" />
                    </Button>
                    <span className="min-w-8 text-center text-base font-bold tabular-nums">
                      {qty}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9"
                      onClick={() => setQty((prev) => Math.min(999, prev + 1))}
                      disabled={isPending}
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-right">
                  <p className="text-[10px] font-medium text-[#D6000D]">
                    Total Pengurangan
                  </p>
                  <p className="text-xl font-bold tabular-nums text-[#D6000D]">
                    −{previewDeduction}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="penalty-note">
                  Catatan / Alasan{" "}
                  {logMode === "MANUAL" ? (
                    <span className="text-[#D6000D]">* (wajib)</span>
                  ) : (
                    <span className="text-muted-foreground">(opsional)</span>
                  )}
                </Label>
                <Textarea
                  id="penalty-note"
                  rows={2}
                  maxLength={400}
                  placeholder={
                    logMode === "MANUAL"
                      ? "Jelaskan alasan pengurangan nilai..."
                      : "Contoh: Menit ke-4 lebih 20 detik..."
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={isPending}
                  required={logMode === "MANUAL"}
                />
              </div>

              <Button
                type="submit"
                className="w-full gap-1.5 bg-[#D6000D] text-white hover:bg-[#B5000B]"
                disabled={
                  isPending ||
                  !effectiveParticipantId ||
                  (logMode === "PRESET" && !effectiveRuleId)
                }
              >
                <MinusCircle className="size-4" />
                {isPending ? "Menyimpan..." : "Simpan Pengurangan Nilai"}
              </Button>
            </form>

            {logMessage ? (
              <p
                className={
                  logMessage.type === "error"
                    ? "text-xs font-medium text-destructive"
                    : "text-xs font-medium text-emerald-700"
                }
              >
                {logMessage.text}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* C. Riwayat Penalti */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Riwayat Pengurangan Nilai — {activeCategoryName}
            </CardTitle>
            <CardDescription>
              {filteredLogs.length} catatan penalti ditampilkan.
            </CardDescription>
          </div>
          <select
            value={filterParticipantId}
            onChange={(e) => setFilterParticipantId(e.target.value)}
            className="flex h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs outline-none sm:w-56"
          >
            <option value="ALL">Semua peserta ({categoryParticipants.length})</option>
            {categoryParticipants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </CardHeader>
        <CardContent>
          {filteredLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada pengurangan nilai yang tercatat pada filter ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Peserta</th>
                    <th className="py-2 pr-3 font-medium">Pelanggaran</th>
                    <th className="py-2 pr-3 text-center font-medium">Qty</th>
                    <th className="py-2 pr-3 text-right font-medium">Potongan</th>
                    <th className="py-2 pr-3 font-medium">Pencatat</th>
                    <th className="py-2 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-3">
                        <span className="font-mono text-xs text-muted-foreground">
                          {log.participantCode}
                        </span>
                        <p className="font-medium text-[#2B2F36]">
                          {log.participantName}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium">{log.label}</p>
                        {log.note ? (
                          <p className="text-xs text-muted-foreground">
                            {log.note}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-3 text-center tabular-nums">
                        {log.qty}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#D6000D]">
                        −{log.totalDeduction}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                        {log.recordedBy}
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Hapus penalti ${log.label}`}
                          onClick={() =>
                            setConfirmDelete({
                              kind: "log",
                              id: log.id,
                              label: `${log.participantCode} — ${log.label}`,
                            })
                          }
                          disabled={isPending}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Preset Dialog */}
      <Dialog
        open={Boolean(editingRule)}
        onOpenChange={(open) => {
          if (!open) setEditingRule(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Preset Pelanggaran</DialogTitle>
            <DialogDescription>
              Perubahan berlaku untuk input penalti berikutnya (tidak mengubah
              riwayat yang sudah tercatat).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateRule} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-rule-name">Nama Pelanggaran</Label>
              <Input
                id="edit-rule-name"
                value={editRuleName}
                onChange={(e) => setEditRuleName(e.target.value)}
                disabled={isPending}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-rule-points">Potongan per Satuan</Label>
                <Input
                  id="edit-rule-points"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="10000"
                  value={editRulePoints}
                  onChange={(e) => setEditRulePoints(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-rule-unit">Label Satuan</Label>
                <Input
                  id="edit-rule-unit"
                  value={editRuleUnit}
                  onChange={(e) => setEditRuleUnit(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditingRule(null)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button
                type="submit"
                className="bg-[#2B468B] text-white hover:bg-[#233A73]"
                disabled={isPending}
              >
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onOpenChange={(open) => {
          if (!open) setConfirmDelete(null);
        }}
        title={
          confirmDelete?.kind === "rule"
            ? "Hapus Preset Pelanggaran?"
            : "Hapus Catatan Penalti?"
        }
        description={
          confirmDelete?.kind === "rule"
            ? `Preset "${confirmDelete.label}" akan dihapus dari jenjang ini. Riwayat penalti yang sudah tercatat tetap aman.`
            : `Catatan penalti "${confirmDelete?.label ?? ""}" akan dihapus dan nilai akhir peserta akan otomatis dihitung ulang.`
        }
        confirmLabel="Ya, Hapus"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />

      {/* Copy Presets Dialog */}
      <Dialog open={copyModalOpen} onOpenChange={setCopyModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Duplikasi Preset Pelanggaran</DialogTitle>
            <DialogDescription>
              Salin <strong>{categoryRules.length} preset</strong> dari{" "}
              <strong>{activeCategoryName}</strong> ke jenjang yang dipilih.
              Preset dengan nama yang sudah sama tidak akan digandakan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {otherCategories.map((cat) => {
              const targetCount = rules.filter(
                (r) => r.categoryId === cat.id
              ).length;
              return (
                <label
                  key={cat.id}
                  htmlFor={`copy-pen-cat-${cat.id}`}
                  className="flex cursor-pointer items-center justify-between rounded-lg border bg-[#F8FAFC] px-3 py-2.5 text-sm hover:border-[#2B468B]/40"
                >
                  <span className="flex items-center gap-2.5 font-medium">
                    <Checkbox
                      id={`copy-pen-cat-${cat.id}`}
                      checked={copyTargetIds.includes(cat.id)}
                      onCheckedChange={() => toggleCopyTarget(cat.id)}
                      disabled={isPending}
                    />
                    {cat.name}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {targetCount > 0 ? `${targetCount} preset` : "Kosong"}
                  </Badge>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setCopyModalOpen(false)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending || copyTargetIds.length === 0}
              onClick={handleConfirmCopyPresets}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Copy className="size-4" />
              Duplikasi ke {copyTargetIds.length} Jenjang
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
