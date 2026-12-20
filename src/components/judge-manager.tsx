"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Save, Trash2, UserCheck } from "lucide-react";
import {
  addJudgeAction,
  deleteJudgeAction,
  updateJudgeCategoriesAction,
} from "@/app/events/[id]/actions";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatJudgeCriteriaSummary,
  parseCriteriaAssignments,
  type CriteriaAssignments,
} from "@/core/judge-auth";

export interface SimpleSectionOption {
  id: string;
  title: string;
}

export interface JudgeListItem {
  id: string;
  name: string;
  categoryIds: string[];
  canManagePenalty: boolean;
  canManageBracket: boolean;
  canManageTimer: boolean;
  canScanTickets: boolean;
  criteriaAssignments: CriteriaAssignments;
}

export interface SimpleCategory {
  id: string;
  name: string;
  format?: string;
}

function cleanAssignmentsForCategories(
  activeCatIds: string[],
  draft: CriteriaAssignments
): CriteriaAssignments {
  const out: CriteriaAssignments = {};
  for (const catId of activeCatIds) {
    const selected = draft[catId];
    if (selected && selected.length > 0) {
      out[catId] = selected;
    }
  }
  return out;
}

export function JudgeManager({
  eventId,
  hasBracketModule = false,
  categories,
  rubricSectionsByCategory,
  judges,
}: {
  eventId: string;
  hasBracketModule?: boolean;
  categories: SimpleCategory[];
  rubricSectionsByCategory: Record<string, SimpleSectionOption[]>;
  judges: JudgeListItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Add form state
  const [name, setName] = useState("");
  const [allCategories, setAllCategories] = useState(true);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [canManagePenalty, setCanManagePenalty] = useState(false);
  const [canManageBracket, setCanManageBracket] = useState(false);
  const [canManageTimer, setCanManageTimer] = useState(false);
  const [canScanTickets, setCanScanTickets] = useState(false);
  const [criteriaDraft, setCriteriaDraft] = useState<CriteriaAssignments>({});

  // Edit modal state
  const [editingJudge, setEditingJudge] = useState<JudgeListItem | null>(null);
  const [editAllCategories, setEditAllCategories] = useState(true);
  const [editCategoryIds, setEditCategoryIds] = useState<string[]>([]);
  const [editCanManagePenalty, setEditCanManagePenalty] = useState(false);
  const [editCanManageBracket, setEditCanManageBracket] = useState(false);
  const [editCanManageTimer, setEditCanManageTimer] = useState(false);
  const [editCanScanTickets, setEditCanScanTickets] = useState(false);
  const [editCriteriaDraft, setEditCriteriaDraft] =
    useState<CriteriaAssignments>({});

  const [deleteTarget, setDeleteTarget] = useState<JudgeListItem | null>(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const visibleAddCatIds = allCategories
    ? categories.map((c) => c.id)
    : selectedCategoryIds;

  const visibleEditCatIds = editAllCategories
    ? categories.map((c) => c.id)
    : editCategoryIds;

  function toggleCategory(
    catId: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setter((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  function toggleSection(
    catId: string,
    sectionId: string,
    setter: React.Dispatch<React.SetStateAction<CriteriaAssignments>>
  ) {
    setter((prev) => {
      const current = prev[catId] ?? [];
      const next = current.includes(sectionId)
        ? current.filter((id) => id !== sectionId)
        : [...current, sectionId];
      const updated = { ...prev };
      if (next.length > 0) updated[catId] = next;
      else delete updated[catId];
      return updated;
    });
  }

  function clearSectionsForCategory(
    catId: string,
    setter: React.Dispatch<React.SetStateAction<CriteriaAssignments>>
  ) {
    setter((prev) => {
      const updated = { ...prev };
      delete updated[catId];
      return updated;
    });
  }

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    if (!allCategories && selectedCategoryIds.length === 0) {
      setMessage({
        type: "error",
        text: "Pilih minimal 1 jenjang atau centang 'Akses semua jenjang'.",
      });
      return;
    }

    const cleanedAssignments = cleanAssignmentsForCategories(
      visibleAddCatIds,
      criteriaDraft
    );

    startTransition(async () => {
      const result = await addJudgeAction(eventId, {
        name,
        categoryIds: allCategories ? [] : selectedCategoryIds,
        criteriaAssignments: cleanedAssignments,
        canManagePenalty,
        canManageBracket,
        canManageTimer,
        canScanTickets,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setName("");
      setAllCategories(true);
      setSelectedCategoryIds([]);
      setCanManagePenalty(false);
      setCanManageBracket(false);
      setCanManageTimer(false);
      setCanScanTickets(false);
      setCriteriaDraft({});
      setMessage({ type: "success", text: "Juri berhasil didaftarkan." });
      router.refresh();
    });
  }

  function openEditModal(judge: JudgeListItem) {
    setEditingJudge(judge);
    setEditAllCategories(judge.categoryIds.length === 0);
    setEditCategoryIds([...judge.categoryIds]);
    setEditCanManagePenalty(judge.canManagePenalty);
    setEditCanManageBracket(judge.canManageBracket);
    setEditCanManageTimer(judge.canManageTimer);
    setEditCanScanTickets(judge.canScanTickets);
    setEditCriteriaDraft(parseCriteriaAssignments(judge.criteriaAssignments));
  }

  function handleSaveEdit() {
    if (!editingJudge) return;
    if (!editAllCategories && editCategoryIds.length === 0) {
      setMessage({
        type: "error",
        text: "Pilih minimal 1 jenjang atau centang 'Akses semua jenjang'.",
      });
      setEditingJudge(null);
      return;
    }

    const cleanedAssignments = cleanAssignmentsForCategories(
      visibleEditCatIds,
      editCriteriaDraft
    );

    setMessage(null);
    startTransition(async () => {
      const result = await updateJudgeCategoriesAction(
        eventId,
        editingJudge.id,
        editAllCategories ? [] : editCategoryIds,
        cleanedAssignments,
        editCanManagePenalty,
        editCanManageBracket,
        editCanManageTimer,
        editCanScanTickets
      );
      setEditingJudge(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Penugasan juri "${editingJudge.name}" diperbarui.`,
      });
      router.refresh();
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const judge = deleteTarget;
    setMessage(null);
    startTransition(async () => {
      const result = await deleteJudgeAction(eventId, judge.id);
      setDeleteTarget(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({ type: "success", text: `Juri "${judge.name}" dihapus.` });
      router.refresh();
    });
  }

  function renderCriteriaPicker(
    activeCatIds: string[],
    draft: CriteriaAssignments,
    setter: React.Dispatch<React.SetStateAction<CriteriaAssignments>>,
    idPrefix: string
  ) {
    const categoriesWithSections = categories.filter(
      (cat) =>
        activeCatIds.includes(cat.id) &&
        (rubricSectionsByCategory[cat.id]?.length ?? 0) > 0
    );

    if (categoriesWithSections.length === 0) return null;

    return (
      <div className="space-y-2.5 rounded-lg border bg-white p-3">
        <p className="text-xs font-semibold text-[#2B2F36]">
          Penugasan Kriteria Utama{" "}
          <span className="font-normal text-muted-foreground">
            (opsional — kosongkan untuk mengizinkan semua kriteria)
          </span>
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {categoriesWithSections.map((cat) => {
            const sections = rubricSectionsByCategory[cat.id] ?? [];
            const chosen = draft[cat.id] ?? [];
            const isAll = chosen.length === 0;

            return (
              <div
                key={cat.id}
                className="space-y-2 rounded-lg border bg-[#F8FAFC] p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2B468B]">
                    {cat.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => clearSectionsForCategory(cat.id, setter)}
                    className={
                      isAll
                        ? "rounded bg-[#2B468B] px-1.5 py-0.5 text-[10px] font-semibold text-white"
                        : "rounded border bg-white px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:text-[#2B2F36]"
                    }
                  >
                    Semua Kriteria
                  </button>
                </div>

                <div className="space-y-1.5">
                  {sections.map((sec) => (
                    <label
                      key={sec.id}
                      htmlFor={`${idPrefix}-${cat.id}-${sec.id}`}
                      className="flex cursor-pointer items-center gap-2 text-xs text-[#2B2F36]"
                    >
                      <Checkbox
                        id={`${idPrefix}-${cat.id}-${sec.id}`}
                        checked={chosen.includes(sec.id)}
                        onCheckedChange={() =>
                          toggleSection(cat.id, sec.id, setter)
                        }
                        disabled={isPending}
                      />
                      <span className="truncate">{sec.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="size-4 text-primary" />
              Master Juri
            </CardTitle>
            <CardDescription>
              Atur nama juri resmi, jenjang, hingga{" "}
              <strong>Kriteria Utama</strong> spesifik yang boleh dinilai.
            </CardDescription>
          </div>
          <Badge variant="secondary">{judges.length} juri</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          onSubmit={handleAdd}
          className="space-y-4 rounded-lg border bg-muted/30 p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="master-judge-name">Nama Lengkap Juri</Label>
              <Input
                id="master-judge-name"
                placeholder="Contoh: Kapten Budi Santoso"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isPending}
                required
              />
            </div>
            <Button type="submit" disabled={isPending} className="gap-1.5">
              <Plus className="size-4" />
              Tambah Juri
            </Button>
          </div>

          <div className="space-y-2.5">
            <label
              htmlFor="judge-all-categories"
              className="flex cursor-pointer items-center gap-2 text-sm font-medium"
            >
              <Checkbox
                id="judge-all-categories"
                checked={allCategories}
                onCheckedChange={(checked) => setAllCategories(checked === true)}
                disabled={isPending}
              />
              Akses semua jenjang / divisi
            </label>

            {!allCategories ? (
              categories.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Tambahkan jenjang terlebih dahulu untuk membatasi akses juri.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 pl-6 pt-0.5">
                  {categories.map((cat) => (
                    <label
                      key={cat.id}
                      htmlFor={`judge-cat-${cat.id}`}
                      className="flex cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm"
                    >
                      <Checkbox
                        id={`judge-cat-${cat.id}`}
                        checked={selectedCategoryIds.includes(cat.id)}
                        onCheckedChange={() =>
                          toggleCategory(cat.id, setSelectedCategoryIds)
                        }
                        disabled={isPending}
                      />
                      {cat.name}
                    </label>
                  ))}
                </div>
              )
            ) : null}

            {renderCriteriaPicker(
              visibleAddCatIds,
              criteriaDraft,
              setCriteriaDraft,
              "add-crit"
            )}

            <label
              htmlFor="judge-can-penalty"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-red-200 bg-red-50/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
            >
              <Checkbox
                id="judge-can-penalty"
                checked={canManagePenalty}
                onCheckedChange={(checked) =>
                  setCanManagePenalty(checked === true)
                }
                disabled={isPending}
              />
              <span>
                Pengawas Pengurangan Nilai (Penalti)
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  — izinkan input penalti lapangan di /juri
                </span>
              </span>
            </label>

            <label
              htmlFor="judge-can-timer"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
            >
              <Checkbox
                id="judge-can-timer"
                checked={canManageTimer}
                onCheckedChange={(checked) =>
                  setCanManageTimer(checked === true)
                }
                disabled={isPending}
              />
              <span>
                Timekeeper (Timer Lapangan)
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  — izinkan jalankan stopwatch &amp; penalti waktu di /juri
                </span>
              </span>
            </label>

            <label
              htmlFor="judge-can-scan-tickets"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-sky-200 bg-sky-50/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
            >
              <Checkbox
                id="judge-can-scan-tickets"
                checked={canScanTickets}
                onCheckedChange={(checked) =>
                  setCanScanTickets(checked === true)
                }
                disabled={isPending}
              />
              <span>
                Petugas QR Gate (Scan Tiket)
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  — izinkan validasi &amp; check-in tiket suporter di /juri
                </span>
              </span>
            </label>

            {hasBracketModule ? (() => {
              const selectedBracketCats = categories.filter(
                (c) => visibleAddCatIds.includes(c.id) && c.format === "BRACKET"
              );
              return (
                <div className="space-y-2">
                  {selectedBracketCats.length > 0 && !canManageBracket ? (
                    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                      Jenjang{" "}
                      <strong>
                        {selectedBracketCats.map((c) => c.name).join(", ")}
                      </strong>{" "}
                      memakai format <strong>Bracket / Liga Round-Robin</strong>{" "}
                      (bukan kriteria rubrik). Centang{" "}
                      <strong>Wasit / Operator Bracket</strong> di bawah agar
                      juri ini bisa menginput skor pertandingan di{" "}
                      <code>/juri</code>.
                    </div>
                  ) : null}
                  <label
                    htmlFor="judge-can-bracket"
                    className="flex cursor-pointer flex-wrap items-center gap-2 rounded-md border border-[#2B468B]/30 bg-[#EEF2FA]/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
                  >
                    <Checkbox
                      id="judge-can-bracket"
                      checked={canManageBracket}
                      onCheckedChange={(checked) =>
                        setCanManageBracket(checked === true)
                      }
                      disabled={isPending}
                    />
                    <span>
                      Wasit / Operator Bracket
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        — izinkan input skor grup &amp; bagan gugur di /juri
                      </span>
                    </span>
                    {selectedBracketCats.length > 0 && !canManageBracket ? (
                      <Badge className="ml-auto bg-[#2B468B] text-[10px] text-white">
                        Perlu untuk {selectedBracketCats.map((c) => c.name).join(", ")}
                      </Badge>
                    ) : null}
                  </label>
                </div>
              );
            })() : null}
          </div>
        </form>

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

        {judges.length === 0 ? (
          <p className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
            Belum ada juri terdaftar. Daftarkan nama juri agar mereka bisa masuk
            ke portal penilaian.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Juri</TableHead>
                  <TableHead>Penugasan Jenjang &amp; Kriteria</TableHead>
                  <TableHead className="w-[100px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {judges.map((judge) => {
                  const targetCats =
                    judge.categoryIds.length === 0
                      ? categories
                      : categories.filter((c) =>
                          judge.categoryIds.includes(c.id)
                        );
                  const rubricTargetCats = targetCats.filter(
                    (c) => (rubricSectionsByCategory[c.id]?.length ?? 0) > 0
                  );
                  const hasAnySpecificCriteria = rubricTargetCats.some(
                    (c) => (judge.criteriaAssignments[c.id]?.length ?? 0) > 0
                  );
                  const displayedCats =
                    judge.categoryIds.length === 0
                      ? rubricTargetCats
                      : targetCats;

                  return (
                    <TableRow key={judge.id}>
                      <TableCell className="font-medium">{judge.name}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {judge.categoryIds.length === 0 &&
                          !hasAnySpecificCriteria ? (
                            <Badge variant="default">
                              {rubricTargetCats.length > 0
                                ? "Semua Jenjang · Semua Kriteria"
                                : "Semua Jenjang"}
                            </Badge>
                          ) : (
                            displayedCats.map((cat) => {
                              const sections =
                                rubricSectionsByCategory[cat.id] ?? [];
                              const hasSections = sections.length > 0;
                              const critLabel = hasSections
                                ? formatJudgeCriteriaSummary(
                                    judge.criteriaAssignments,
                                    cat.id,
                                    sections
                                  )
                                : null;
                              return (
                                <Badge
                                  key={cat.id}
                                  variant="outline"
                                  className="border-[#2B468B]/30 bg-[#EEF2FA]/60 text-[11px] font-medium text-[#1E336B]"
                                >
                                  {critLabel
                                    ? `${cat.name}: ${critLabel}`
                                    : cat.name}
                                </Badge>
                              );
                            })
                          )}
                          {judge.canManagePenalty ? (
                            <Badge
                              variant="outline"
                              className="border-red-300 bg-red-50 text-[11px] font-medium text-[#D6000D]"
                            >
                              Pengawas Penalti
                            </Badge>
                          ) : null}
                          {judge.canManageTimer ? (
                            <Badge
                              variant="outline"
                              className="border-emerald-300 bg-emerald-50 text-[11px] font-medium text-emerald-700"
                            >
                              Timekeeper
                            </Badge>
                          ) : null}
                          {judge.canScanTickets ? (
                            <Badge
                              variant="outline"
                              className="border-sky-300 bg-sky-50 text-[11px] font-medium text-sky-700"
                            >
                              Scan Tiket
                            </Badge>
                          ) : null}
                          {judge.canManageBracket ? (
                            <Badge
                              variant="outline"
                              className="border-[#2B468B]/40 bg-[#EEF2FA] text-[11px] font-medium text-[#2B468B]"
                            >
                              Wasit Bracket
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-[#2B468B] hover:bg-[#EEF2FA]"
                            aria-label={`Edit penugasan ${judge.name}`}
                            onClick={() => openEditModal(judge)}
                            disabled={isPending}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Hapus juri ${judge.name}`}
                            onClick={() => setDeleteTarget(judge)}
                            disabled={isPending}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {/* Edit Penugasan Modal */}
      <Dialog
        open={editingJudge !== null}
        onOpenChange={(open) => {
          if (!open) setEditingJudge(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Penugasan — {editingJudge?.name}</DialogTitle>
            <DialogDescription>
              Ubah jenjang dan kriteria utama yang boleh dinilai juri ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <label
              htmlFor="edit-all-cats"
              className="flex cursor-pointer items-center gap-2 text-sm font-medium"
            >
              <Checkbox
                id="edit-all-cats"
                checked={editAllCategories}
                onCheckedChange={(checked) =>
                  setEditAllCategories(checked === true)
                }
                disabled={isPending}
              />
              Akses semua jenjang / divisi
            </label>

            {!editAllCategories ? (
              <div className="flex flex-wrap gap-2 pl-6">
                {categories.map((cat) => (
                  <label
                    key={cat.id}
                    htmlFor={`edit-cat-${cat.id}`}
                    className="flex cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm"
                  >
                    <Checkbox
                      id={`edit-cat-${cat.id}`}
                      checked={editCategoryIds.includes(cat.id)}
                      onCheckedChange={() =>
                        toggleCategory(cat.id, setEditCategoryIds)
                      }
                      disabled={isPending}
                    />
                    {cat.name}
                  </label>
                ))}
              </div>
            ) : null}

            {renderCriteriaPicker(
              visibleEditCatIds,
              editCriteriaDraft,
              setEditCriteriaDraft,
              "edit-crit"
            )}

            <label
              htmlFor="edit-can-penalty"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-red-200 bg-red-50/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
            >
              <Checkbox
                id="edit-can-penalty"
                checked={editCanManagePenalty}
                onCheckedChange={(checked) =>
                  setEditCanManagePenalty(checked === true)
                }
                disabled={isPending}
              />
              <span>Pengawas Pengurangan Nilai (Penalti)</span>
            </label>

            <label
              htmlFor="edit-can-timer"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
            >
              <Checkbox
                id="edit-can-timer"
                checked={editCanManageTimer}
                onCheckedChange={(checked) =>
                  setEditCanManageTimer(checked === true)
                }
                disabled={isPending}
              />
              <span>Timekeeper (Timer Lapangan)</span>
            </label>

            <label
              htmlFor="edit-can-scan-tickets"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-sky-200 bg-sky-50/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
            >
              <Checkbox
                id="edit-can-scan-tickets"
                checked={editCanScanTickets}
                onCheckedChange={(checked) =>
                  setEditCanScanTickets(checked === true)
                }
                disabled={isPending}
              />
              <span>Petugas QR Gate (Scan Tiket)</span>
            </label>

            {hasBracketModule ? (() => {
              const selectedEditBracketCats = categories.filter(
                (c) => visibleEditCatIds.includes(c.id) && c.format === "BRACKET"
              );
              return (
                <div className="space-y-2">
                  {selectedEditBracketCats.length > 0 && !editCanManageBracket ? (
                    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                      Centang kotak di bawah agar juri ini dapat menginput skor
                      pertandingan untuk{" "}
                      <strong>
                        {selectedEditBracketCats.map((c) => c.name).join(", ")}
                      </strong>
                      .
                    </div>
                  ) : null}
                  <label
                    htmlFor="edit-can-bracket"
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-[#2B468B]/30 bg-[#EEF2FA]/60 px-3 py-2 text-sm font-medium text-[#2B2F36]"
                  >
                    <Checkbox
                      id="edit-can-bracket"
                      checked={editCanManageBracket}
                      onCheckedChange={(checked) =>
                        setEditCanManageBracket(checked === true)
                      }
                      disabled={isPending}
                    />
                    <span>Wasit / Operator Bracket</span>
                  </label>
                </div>
              );
            })() : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditingJudge(null)}
              disabled={isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleSaveEdit}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Save className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan Penugasan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Juri dari Master?"
        description={
          <>
            Juri <strong>{deleteTarget?.name}</strong> tidak akan bisa lagi
            masuk ke portal penilaian menggunakan PIN event.
          </>
        }
        confirmLabel="Ya, Hapus"
        destructive
        loading={isPending}
        onConfirm={confirmDelete}
      />
    </Card>
  );
}
