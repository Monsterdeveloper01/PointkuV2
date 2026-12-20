"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, Copy, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import {
  addAwardRuleAction,
  copyAwardRulesToCategoriesAction,
  deleteAwardRuleAction,
  updateAwardRuleAction,
} from "@/app/events/[id]/awards/actions";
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
import {
  isCriteriaSourceType,
  type AwardSourceType,
  type ComputedAwardResult,
} from "@/modules/leaderboard/awards";

export interface AwardCategoryTab {
  id: string;
  name: string;
  ruleCount: number;
}

export interface AwardSectionOption {
  id: string;
  title: string;
}

export interface AwardRuleRow {
  id: string;
  name: string;
  sourceType: AwardSourceType;
  criteriaIds: string[];
  rankStart: number;
  rankEnd: number;
  sortOrder: number;
}

export function AwardManager({
  eventId,
  categories,
  activeCategoryId,
  activeCategoryName,
  sections,
  rules,
  computedAwards,
}: {
  eventId: string;
  categories: AwardCategoryTab[];
  activeCategoryId: string;
  activeCategoryName: string;
  sections: AwardSectionOption[];
  rules: AwardRuleRow[];
  computedAwards: ComputedAwardResult[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Add form state
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState<AwardSourceType>("TOTAL_FINAL");
  const [criteriaIds, setCriteriaIds] = useState<string[]>([]);
  const [rankStart, setRankStart] = useState("1");
  const [rankEnd, setRankEnd] = useState("1");
  const [sortOrder, setSortOrder] = useState(String(rules.length + 1));

  // Edit modal state
  const [editingRule, setEditingRule] = useState<AwardRuleRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editSourceType, setEditSourceType] =
    useState<AwardSourceType>("TOTAL_FINAL");
  const [editCriteriaIds, setEditCriteriaIds] = useState<string[]>([]);
  const [editRankStart, setEditRankStart] = useState("1");
  const [editRankEnd, setEditRankEnd] = useState("1");
  const [editSortOrder, setEditSortOrder] = useState("0");

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] = useState<AwardRuleRow | null>(null);

  // Copy awards dialog
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyTargetIds, setCopyTargetIds] = useState<string[]>([]);
  const otherCategories = categories.filter((c) => c.id !== activeCategoryId);

  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  function toggleCriteria(
    id: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function applyQuickPreset(preset: {
    name: string;
    sourceType: AwardSourceType;
    rankStart: string;
    rankEnd: string;
  }) {
    setName(preset.name);
    setSourceType(preset.sourceType);
    setRankStart(preset.rankStart);
    setRankEnd(preset.rankEnd);
    setCriteriaIds([]);
  }

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    startTransition(async () => {
      const result = await addAwardRuleAction(eventId, activeCategoryId, {
        name,
        sourceType,
        criteriaIds: isCriteriaSourceType(sourceType) ? criteriaIds : [],
        rankStart,
        rankEnd,
        sortOrder,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setName("");
      setCriteriaIds([]);
      setRankStart("1");
      setRankEnd("1");
      setSortOrder(String(rules.length + 2));
      setMessage({
        type: "success",
        text: "Kategori juara berhasil ditambahkan.",
      });
      router.refresh();
    });
  }

  function openEdit(rule: AwardRuleRow) {
    setEditingRule(rule);
    setEditName(rule.name);
    setEditSourceType(rule.sourceType);
    setEditCriteriaIds([...rule.criteriaIds]);
    setEditRankStart(String(rule.rankStart));
    setEditRankEnd(String(rule.rankEnd));
    setEditSortOrder(String(rule.sortOrder));
  }

  function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingRule) return;
    setMessage(null);

    startTransition(async () => {
      const result = await updateAwardRuleAction(eventId, editingRule.id, {
        name: editName,
        sourceType: editSourceType,
        criteriaIds: isCriteriaSourceType(editSourceType)
          ? editCriteriaIds
          : [],
        rankStart: editRankStart,
        rankEnd: editRankEnd,
        sortOrder: editSortOrder,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setEditingRule(null);
      setMessage({
        type: "success",
        text: "Aturan juara berhasil diperbarui.",
      });
      router.refresh();
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setMessage(null);

    startTransition(async () => {
      const result = await deleteAwardRuleAction(eventId, target.id);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Aturan juara "${target.name}" dihapus.`,
      });
      router.refresh();
    });
  }

  function openCopyAwardsModal() {
    setCopyTargetIds(otherCategories.map((c) => c.id));
    setCopyModalOpen(true);
  }

  function toggleCopyTarget(catId: string) {
    setCopyTargetIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  function handleConfirmCopyAwards() {
    if (copyTargetIds.length === 0) return;
    setMessage(null);
    startTransition(async () => {
      const result = await copyAwardRulesToCategoriesAction(
        eventId,
        activeCategoryId,
        copyTargetIds
      );
      setCopyModalOpen(false);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      const extraNote =
        result.unmatchedCriteriaCount > 0
          ? ` (${result.unmatchedCriteriaCount} aturan kriteria khusus perlu dipilih ulang kriterianya di jenjang tujuan karena nama section berbeda.)`
          : "";
      setMessage({
        type: "success",
        text:
          result.copiedCount > 0
            ? `${result.copiedCount} aturan juara disalin ke ${result.targetCount} jenjang lain.${extraNote}`
            : "Semua aturan juara dengan nama yang sama sudah ada di jenjang tujuan.",
      });
      router.refresh();
    });
  }

  function describeSource(rule: AwardRuleRow): string {
    if (rule.sourceType === "TOTAL_RAW") return "Nilai Murni (Sebelum Penalti)";
    if (isCriteriaSourceType(rule.sourceType)) {
      const titles = rule.criteriaIds
        .map((id) => sections.find((s) => s.id === id)?.title)
        .filter((t): t is string => Boolean(t));
      const suffix =
        rule.sourceType === "CRITERIA_FINAL" ? " (Setelah Penalti)" : " (Murni)";
      return titles.length > 0
        ? `Kriteria${suffix}: ${titles.join(", ")}`
        : `Kriteria Khusus${suffix}`;
    }
    return "Nilai Akhir (Setelah Penalti)";
  }

  return (
    <div className="space-y-6">
      {/* Category Tabs */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
          <CardDescription>
            Setiap jenjang dapat memiliki susunan kategori juara &amp; peringkat
            tersendiri.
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
                className={
                  isActive
                    ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                    : "gap-1.5"
                }
              >
                <Link href={`/events/${eventId}/awards?categoryId=${cat.id}`}>
                  {cat.name}
                  <Badge
                    variant={isActive ? "secondary" : "outline"}
                    className="text-[10px] tabular-nums"
                  >
                    {cat.ruleCount}
                  </Badge>
                </Link>
              </Button>
            );
          })}
        </CardContent>
      </Card>

      {/* Form Tambah Aturan Juara */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Tambah Kategori Juara — {activeCategoryName}
          </CardTitle>
          <CardDescription>
            Gunakan preset cepat di bawah atau rakit sendiri gelar juara yang
            terhubung otomatis ke rubrik &amp; penalti.
          </CardDescription>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {[
              {
                name: "Juara Umum",
                sourceType: "TOTAL_FINAL" as const,
                rankStart: "1",
                rankEnd: "1",
              },
              {
                name: "Juara Utama",
                sourceType: "TOTAL_FINAL" as const,
                rankStart: "1",
                rankEnd: "3",
              },
              {
                name: "Juara Harapan",
                sourceType: "TOTAL_FINAL" as const,
                rankStart: "4",
                rankEnd: "6",
              },
              {
                name: "Juara Favorit / Murni",
                sourceType: "TOTAL_RAW" as const,
                rankStart: "1",
                rankEnd: "1",
              },
            ].map((preset) => (
              <Button
                key={preset.name}
                type="button"
                size="sm"
                variant="outline"
                className="h-7 bg-[#F8FAFC] text-xs"
                onClick={() => applyQuickPreset(preset)}
              >
                + {preset.name}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1.2fr_90px_90px_90px]">
              <div className="space-y-1.5">
                <Label htmlFor="award-name">Nama Gelar / Juara</Label>
                <Input
                  id="award-name"
                  placeholder="Contoh: Juara Utama, Juara Kostum"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="award-source">Sumber Nilai</Label>
                <select
                  id="award-source"
                  value={sourceType}
                  onChange={(e) =>
                    setSourceType(e.target.value as AwardSourceType)
                  }
                  disabled={isPending}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                >
                  <option value="TOTAL_FINAL">
                    Nilai Akhir (Setelah Penalti)
                  </option>
                  <option value="TOTAL_RAW">
                    Nilai Murni (Sebelum Penalti)
                  </option>
                  <option value="CRITERIA">
                    Kriteria Khusus — Murni (Sebelum Penalti)
                  </option>
                  <option value="CRITERIA_FINAL">
                    Kriteria Khusus — Setelah Penalti
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="award-start">Dari Rank</Label>
                <Input
                  id="award-start"
                  type="number"
                  min="1"
                  max="999"
                  value={rankStart}
                  onChange={(e) => setRankStart(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="award-end">S/d Rank</Label>
                <Input
                  id="award-end"
                  type="number"
                  min="1"
                  max="999"
                  value={rankEnd}
                  onChange={(e) => setRankEnd(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="award-order"
                  title="Urutan tampil gelar (angka kecil tampil paling atas di Leaderboard & Berita Acara)"
                >
                  Urutan Tampil
                </Label>
                <Input
                  id="award-order"
                  type="number"
                  min="0"
                  max="9999"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
            </div>

            {isCriteriaSourceType(sourceType) ? (
              <div className="space-y-2 rounded-lg border bg-[#F8FAFC] p-3">
                <p className="text-xs font-semibold text-[#2B2F36]">
                  Pilih Kriteria Utama yang Dihitung:
                </p>
                {sections.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Belum ada Kriteria Utama di rubrik jenjang ini. Atur rubrik
                    terlebih dahulu di menu <strong>Rubrik &amp; Bobot</strong>.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {sections.map((sec) => (
                      <label
                        key={sec.id}
                        htmlFor={`add-award-sec-${sec.id}`}
                        className="flex cursor-pointer items-center gap-2 rounded-md border bg-white px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Checkbox
                          id={`add-award-sec-${sec.id}`}
                          checked={criteriaIds.includes(sec.id)}
                          onCheckedChange={() =>
                            toggleCriteria(sec.id, setCriteriaIds)
                          }
                          disabled={isPending}
                        />
                        {sec.title}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {message ? (
                <p
                  role={message.type === "error" ? "alert" : "status"}
                  className={
                    message.type === "error"
                      ? "text-sm font-medium text-destructive"
                      : "text-sm font-medium text-emerald-700"
                  }
                >
                  {message.text}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  <strong>Rank:</strong> 1–3 = Juara Utama 1–3, 4–6 = Harapan
                  1–3. <strong>Urutan Tampil:</strong> angka kecil tampil paling
                  atas (contoh: 1 = Juara Umum, 2 = Utama, 3 = Harapan).
                </p>
              )}

              <Button
                type="submit"
                disabled={isPending}
                className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <Plus className="size-4" />
                Tambah Juara
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Daftar Aturan Juara */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="size-4 text-[#2B468B]" />
            Daftar Aturan Juara ({rules.length})
          </CardTitle>
          {otherCategories.length > 0 && rules.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0 gap-1.5 self-start border-[#2B468B]/40 bg-white text-xs text-[#2B468B] hover:bg-[#EEF2FA] sm:self-auto"
              onClick={openCopyAwardsModal}
              disabled={isPending}
            >
              <Copy className="size-3.5" />
              Duplikasi ke Jenjang Lain
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {rules.length === 0 ? (
            <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
              Belum ada aturan juara khusus untuk jenjang{" "}
              <strong>{activeCategoryName}</strong>. Klasemen leaderboard dan
              Berita Acara akan memakai peringkat default (1, 2, 3, dst.).
            </p>
          ) : (
            <div className="space-y-2">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        #{rule.sortOrder}
                      </Badge>
                      <span className="font-semibold text-[#2B2F36]">
                        {rule.name}
                      </span>
                      <Badge variant="secondary" className="text-[10px] tabular-nums">
                        Rank {rule.rankStart === rule.rankEnd ? rule.rankStart : `${rule.rankStart}–${rule.rankEnd}`}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {describeSource(rule)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-[#2B468B] hover:bg-[#EEF2FA]"
                      aria-label={`Edit aturan ${rule.name}`}
                      onClick={() => openEdit(rule)}
                      disabled={isPending}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus aturan ${rule.name}`}
                      onClick={() => setDeleteTarget(rule)}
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

      {/* Preview Pemenang Otomatis */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="size-4 text-amber-500" />
            Preview Pemenang Otomatis — {activeCategoryName}
          </CardTitle>
          <CardDescription>
            Dihitung langsung dari nilai juri &amp; pengurangan penalti yang
            sudah masuk. Nilai sama (seri) ditandai badge{" "}
            <strong>Seri</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {computedAwards.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Tambahkan minimal 1 aturan juara di atas untuk melihat preview
              pemenang otomatis.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {computedAwards.map((award) => (
                <div
                  key={award.ruleId}
                  className="overflow-hidden rounded-xl border bg-[#F8FAFC]"
                >
                  <div className="flex items-center justify-between gap-2 border-b bg-white px-4 py-2.5">
                    <div>
                      <h3 className="text-sm font-bold text-[#2B468B]">
                        {award.name}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {award.sourceLabel}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-[10px] tabular-nums">
                      Rank{" "}
                      {award.rankStart === award.rankEnd
                        ? award.rankStart
                        : `${award.rankStart}–${award.rankEnd}`}
                    </Badge>
                  </div>

                  <div className="divide-y">
                    {award.winners.length === 0 ? (
                      <p className="px-4 py-4 text-xs text-muted-foreground">
                        Belum ada peserta yang memenuhi rentang peringkat ini.
                      </p>
                    ) : (
                      award.winners.map((w) => (
                        <div
                          key={`${award.ruleId}-${w.participantId}`}
                          className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-[#2B468B]">
                                {w.titleLabel}
                              </span>
                              {w.isTied ? (
                                <Badge
                                  variant="outline"
                                  className="border-amber-300 bg-amber-50 text-[10px] text-amber-800"
                                >
                                  Seri
                                </Badge>
                              ) : null}
                            </div>
                            <p className="truncate font-medium text-[#2B2F36]">
                              <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                                {w.participantCode}
                              </span>
                              {w.participantName}
                            </p>
                          </div>
                          <span className="shrink-0 font-bold tabular-nums text-[#2B2F36]">
                            {w.score.toFixed(2)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Award Dialog */}
      <Dialog
        open={Boolean(editingRule)}
        onOpenChange={(open) => {
          if (!open) setEditingRule(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Kategori Juara</DialogTitle>
            <DialogDescription>
              Perubahan langsung memperbarui Leaderboard dan Berita Acara.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-award-name">Nama Gelar / Juara</Label>
              <Input
                id="edit-award-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-award-source">Sumber Nilai</Label>
              <select
                id="edit-award-source"
                value={editSourceType}
                onChange={(e) =>
                  setEditSourceType(e.target.value as AwardSourceType)
                }
                disabled={isPending}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
              >
                <option value="TOTAL_FINAL">
                  Nilai Akhir (Setelah Penalti)
                </option>
                <option value="TOTAL_RAW">
                  Nilai Murni (Sebelum Penalti)
                </option>
                <option value="CRITERIA">
                  Kriteria Khusus — Murni (Sebelum Penalti)
                </option>
                <option value="CRITERIA_FINAL">
                  Kriteria Khusus — Setelah Penalti
                </option>
              </select>
            </div>

            {isCriteriaSourceType(editSourceType) && sections.length > 0 ? (
              <div className="space-y-2 rounded-lg border bg-[#F8FAFC] p-3">
                <p className="text-xs font-semibold">Pilih Kriteria Utama:</p>
                <div className="flex flex-wrap gap-2">
                  {sections.map((sec) => (
                    <label
                      key={sec.id}
                      htmlFor={`edit-award-sec-${sec.id}`}
                      className="flex cursor-pointer items-center gap-2 rounded-md border bg-white px-2.5 py-1.5 text-xs font-medium"
                    >
                      <Checkbox
                        id={`edit-award-sec-${sec.id}`}
                        checked={editCriteriaIds.includes(sec.id)}
                        onCheckedChange={() =>
                          toggleCriteria(sec.id, setEditCriteriaIds)
                        }
                        disabled={isPending}
                      />
                      {sec.title}
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-award-start">Dari Rank</Label>
                <Input
                  id="edit-award-start"
                  type="number"
                  min="1"
                  max="999"
                  value={editRankStart}
                  onChange={(e) => setEditRankStart(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-award-end">S/d Rank</Label>
                <Input
                  id="edit-award-end"
                  type="number"
                  min="1"
                  max="999"
                  value={editRankEnd}
                  onChange={(e) => setEditRankEnd(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-award-order">Urutan</Label>
                <Input
                  id="edit-award-order"
                  type="number"
                  min="0"
                  max="9999"
                  value={editSortOrder}
                  onChange={(e) => setEditSortOrder(e.target.value)}
                  disabled={isPending}
                  required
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
                disabled={isPending}
                className="bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Kategori Juara?"
        description={`Aturan juara "${deleteTarget?.name ?? ""}" akan dihapus dari jenjang ${activeCategoryName}. Data nilai peserta tidak terpengaruh.`}
        confirmLabel="Ya, Hapus"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />

      {/* Copy Awards Dialog */}
      <Dialog open={copyModalOpen} onOpenChange={setCopyModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Duplikasi Kategori Juara</DialogTitle>
            <DialogDescription>
              Salin <strong>{rules.length} aturan juara</strong> dari{" "}
              <strong>{activeCategoryName}</strong> ke jenjang yang dipilih.
              Aturan dengan nama yang sudah sama tidak digandakan, dan kriteria
              khusus otomatis dipetakan berdasarkan nama Kriteria Utama.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {otherCategories.map((cat) => (
              <label
                key={cat.id}
                htmlFor={`copy-award-cat-${cat.id}`}
                className="flex cursor-pointer items-center justify-between rounded-lg border bg-[#F8FAFC] px-3 py-2.5 text-sm hover:border-[#2B468B]/40"
              >
                <span className="flex items-center gap-2.5 font-medium">
                  <Checkbox
                    id={`copy-award-cat-${cat.id}`}
                    checked={copyTargetIds.includes(cat.id)}
                    onCheckedChange={() => toggleCopyTarget(cat.id)}
                    disabled={isPending}
                  />
                  {cat.name}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {cat.ruleCount > 0 ? `${cat.ruleCount} aturan` : "Kosong"}
                </Badge>
              </label>
            ))}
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
              onClick={handleConfirmCopyAwards}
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
