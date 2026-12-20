"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, GitFork, Pencil, Plus, Trash2 } from "lucide-react";
import {
  addCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
  updateCategoryFormatAction,
} from "@/app/events/[id]/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  normalizeTournamentFormat,
  type TournamentFormat,
} from "@/modules/bracket/group-stage";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface CategoryListItem {
  id: string;
  name: string;
  format: "RUBRIC" | "BRACKET";
  tournamentFormat: TournamentFormat;
  participantCount: number;
  rubricItemCount: number;
}

const TOURNAMENT_FORMAT_OPTIONS: {
  value: TournamentFormat;
  shortLabel: string;
  badgeLabel: string;
  desc: string;
  badgeClass: string;
}[] = [
  {
    value: "KNOCKOUT",
    shortLabel: "Gugur Langsung",
    badgeLabel: "Bracket · Gugur Langsung",
    desc: "Bagan sistem gugur langsung",
    badgeClass: "border-[#2B468B]/30 bg-[#EEF2FA] text-[#2B468B]",
  },
  {
    value: "ROUND_ROBIN",
    shortLabel: "Liga Round-Robin",
    badgeLabel: "Bracket · Liga Round-Robin",
    desc: "Klasemen grup penuh tanpa babak gugur",
    badgeClass: "border-emerald-600/30 bg-emerald-50 text-emerald-800",
  },
  {
    value: "GROUP_KNOCKOUT",
    shortLabel: "Fase Grup → Gugur",
    badgeLabel: "Bracket · Fase Grup → Gugur",
    desc: "Fase grup lalu tim terbaik lolos ke bracket",
    badgeClass: "border-amber-600/30 bg-amber-50 text-amber-800",
  },
];

function getTournamentOption(fmt: TournamentFormat) {
  return (
    TOURNAMENT_FORMAT_OPTIONS.find((opt) => opt.value === fmt) ??
    TOURNAMENT_FORMAT_OPTIONS[0]
  );
}

const PRESET_CATEGORIES = ["SD", "SMP", "SMA/SMK", "Umum"];

export function CategoryManager({
  eventId,
  rubricEnabled,
  bracketEnabled = false,
  categories,
}: {
  eventId: string;
  rubricEnabled: boolean;
  bracketEnabled?: boolean;
  categories: CategoryListItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [format, setFormat] = useState<"RUBRIC" | "BRACKET">("RUBRIC");
  const [tournamentFormat, setTournamentFormat] =
    useState<TournamentFormat>("KNOCKOUT");
  const [editingCategory, setEditingCategory] =
    useState<CategoryListItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editFormat, setEditFormat] = useState<"RUBRIC" | "BRACKET">("RUBRIC");
  const [editTournamentFormat, setEditTournamentFormat] =
    useState<TournamentFormat>("KNOCKOUT");
  const [deleteTarget, setDeleteTarget] = useState<CategoryListItem | null>(
    null
  );
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const existingLower = new Set(categories.map((c) => c.name.toLowerCase()));
  const availablePresets = PRESET_CATEGORIES.filter(
    (preset) => !existingLower.has(preset.toLowerCase())
  );

  function addByName(categoryName: string) {
    setMessage(null);
    startTransition(async () => {
      const effectiveFormat = bracketEnabled ? format : "RUBRIC";
      const result = await addCategoryAction(eventId, {
        name: categoryName,
        format: effectiveFormat,
        tournamentFormat:
          effectiveFormat === "BRACKET" ? tournamentFormat : "KNOCKOUT",
      });
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setName("");
      setMessage({
        type: "success",
        text: `Jenjang "${categoryName}" berhasil ditambahkan.`,
      });
      router.refresh();
    });
  }

  function handleChangeFormat(
    category: CategoryListItem,
    nextFormat: "RUBRIC" | "BRACKET",
    nextTournamentFormat?: TournamentFormat
  ) {
    const resolvedTournamentFormat =
      nextTournamentFormat ?? category.tournamentFormat ?? "KNOCKOUT";
    if (
      category.format === nextFormat &&
      (nextFormat === "RUBRIC" ||
        category.tournamentFormat === resolvedTournamentFormat)
    ) {
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const result = await updateCategoryFormatAction(
        eventId,
        category.id,
        nextFormat,
        nextFormat === "BRACKET" ? resolvedTournamentFormat : undefined
      );
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Format "${category.name}" diubah ke ${
          nextFormat === "BRACKET"
            ? getTournamentOption(resolvedTournamentFormat).badgeLabel
            : "Rubrik & Nilai"
        }.`,
      });
      router.refresh();
    });
  }

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    addByName(name);
  }

  function openEditModal(category: CategoryListItem) {
    setEditingCategory(category);
    setEditName(category.name);
    setEditFormat(category.format);
    setEditTournamentFormat(
      normalizeTournamentFormat(category.tournamentFormat)
    );
    setMessage(null);
  }

  function handleSaveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingCategory) return;
    setMessage(null);
    startTransition(async () => {
      const effectiveFormat = bracketEnabled ? editFormat : "RUBRIC";
      const result = await updateCategoryAction(eventId, editingCategory.id, {
        name: editName,
        format: effectiveFormat,
        tournamentFormat:
          effectiveFormat === "BRACKET" ? editTournamentFormat : undefined,
      });
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        setEditingCategory(null);
        return;
      }
      setEditingCategory(null);
      setMessage({
        type: "success",
        text: `Jenjang "${editName.trim()}" berhasil diperbarui.`,
      });
      router.refresh();
    });
  }

  function handleDelete(category: CategoryListItem) {
    setDeleteTarget(category);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const category = deleteTarget;
    setMessage(null);
    startTransition(async () => {
      const result = await deleteCategoryAction(eventId, category.id);
      setDeleteTarget(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Jenjang "${category.name}" dihapus.`,
      });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Jenjang / Divisi</CardTitle>
            <CardDescription>
              Pisahkan peserta, rubrik penilaian, dan peringkat berdasarkan
              jenjang (misal: SD, SMP, SMA/SMK, Umum).
            </CardDescription>
          </div>
          <Badge variant="secondary">{categories.length} jenjang</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          onSubmit={handleAdd}
          className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="category-name">Nama Jenjang / Divisi</Label>
            <Input
              id="category-name"
              placeholder="Contoh: SMA/SMK, Purna, Umum"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              required
            />
          </div>
          {bracketEnabled ? (
            <>
              <div className="space-y-1.5 sm:w-44">
                <Label htmlFor="category-format">Format Lomba</Label>
                <select
                  id="category-format"
                  value={format}
                  onChange={(e) =>
                    setFormat(
                      e.target.value === "BRACKET" ? "BRACKET" : "RUBRIC"
                    )
                  }
                  disabled={isPending}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                >
                  <option value="RUBRIC">Rubrik &amp; Nilai</option>
                  <option value="BRACKET">Bracket / Turnamen</option>
                </select>
              </div>
              {format === "BRACKET" ? (
                <div className="space-y-1.5 sm:w-52">
                  <Label htmlFor="category-tournament-format">
                    Mode Turnamen
                  </Label>
                  <select
                    id="category-tournament-format"
                    value={tournamentFormat}
                    onChange={(e) =>
                      setTournamentFormat(
                        normalizeTournamentFormat(e.target.value)
                      )
                    }
                    disabled={isPending}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none"
                  >
                    {TOURNAMENT_FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </>
          ) : null}
          <Button type="submit" disabled={isPending} className="gap-1.5">
            <Plus className="size-4" />
            Tambah Jenjang
          </Button>
        </form>

        {availablePresets.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Tambah cepat:</span>
            {availablePresets.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => addByName(preset)}
                disabled={isPending}
              >
                + {preset}
              </Button>
            ))}
          </div>
        ) : null}

        {message ? (
          <p
            role={message.type === "error" ? "alert" : "status"}
            className={
              message.type === "error"
                ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                : "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400"
            }
          >
            {message.text}
          </p>
        ) : null}

        {categories.length === 0 ? (
          <p className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
            Belum ada jenjang. Tambahkan minimal 1 jenjang sebelum mendaftarkan
            peserta atau mengatur rubrik.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jenjang / Divisi</TableHead>
                  {bracketEnabled ? (
                    <TableHead className="w-[240px]">Format Lomba</TableHead>
                  ) : null}
                  <TableHead className="w-[100px] text-center">
                    Peserta
                  </TableHead>
                  {rubricEnabled ? (
                    <TableHead className="w-[150px] text-center">
                      Sub-Kriteria
                    </TableHead>
                  ) : null}
                  <TableHead className="w-[160px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    {bracketEnabled ? (
                      <TableCell>
                        <div className="flex flex-col items-start gap-1.5">
                          {cat.format === "BRACKET" ? (
                            <Badge
                              variant="outline"
                              className={
                                getTournamentOption(cat.tournamentFormat)
                                  .badgeClass
                              }
                            >
                              {
                                getTournamentOption(cat.tournamentFormat)
                                  .badgeLabel
                              }
                            </Badge>
                          ) : (
                            <Badge variant="secondary">Rubrik &amp; Nilai</Badge>
                          )}
                          <select
                            aria-label={`Format lomba ${cat.name}`}
                            value={
                              cat.format === "BRACKET"
                                ? `BRACKET:${cat.tournamentFormat}`
                                : "RUBRIC"
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "RUBRIC") {
                                handleChangeFormat(cat, "RUBRIC");
                              } else {
                                const [, rawMode] = val.split(":");
                                handleChangeFormat(
                                  cat,
                                  "BRACKET",
                                  normalizeTournamentFormat(rawMode)
                                );
                              }
                            }}
                            disabled={isPending}
                            className="flex h-7 w-full rounded-md border border-input bg-background px-2 text-[11px] text-muted-foreground shadow-xs outline-none hover:text-foreground"
                          >
                            <option value="RUBRIC">Rubrik &amp; Nilai</option>
                            {TOURNAMENT_FORMAT_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={`BRACKET:${opt.value}`}
                              >
                                {opt.badgeLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                      </TableCell>
                    ) : null}
                    <TableCell className="text-center">
                      <Badge variant="outline">{cat.participantCount}</Badge>
                    </TableCell>
                    {rubricEnabled ? (
                      <TableCell className="text-center">
                        {cat.format === "BRACKET" ? (
                          <span className="text-xs text-muted-foreground">
                            — (Bracket)
                          </span>
                        ) : (
                          <Badge
                            variant={
                              cat.rubricItemCount > 0 ? "secondary" : "outline"
                            }
                          >
                            {cat.rubricItemCount} item
                          </Badge>
                        )}
                      </TableCell>
                    ) : null}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {cat.format === "BRACKET" && bracketEnabled ? (
                          <Button asChild variant="outline" size="sm" className="gap-1">
                            <Link href={`/events/${eventId}/bracket?categoryId=${cat.id}`}>
                              <GitFork className="size-3.5" />
                              Bracket
                            </Link>
                          </Button>
                        ) : rubricEnabled ? (
                          <Button asChild variant="outline" size="sm" className="gap-1">
                            <Link href={`/events/${eventId}/rubric?categoryId=${cat.id}`}>
                              <ClipboardCheck className="size-3.5" />
                              Rubrik
                            </Link>
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-[#2B468B] hover:bg-[#EEF2FA]"
                          aria-label={`Edit jenjang ${cat.name}`}
                          onClick={() => openEditModal(cat)}
                          disabled={isPending}
                          title={`Edit ${cat.name}`}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Hapus jenjang ${cat.name}`}
                          onClick={() => handleDelete(cat)}
                          disabled={isPending || cat.participantCount > 0}
                          title={
                            cat.participantCount > 0
                              ? "Hapus peserta pada jenjang ini terlebih dahulu"
                              : `Hapus ${cat.name}`
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog
        open={Boolean(editingCategory)}
        onOpenChange={(open) => {
          if (!open) setEditingCategory(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Jenjang / Divisi</DialogTitle>
            <DialogDescription>
              Ubah nama jenjang atau pilih apakah memakai penilaian Rubrikasi
              atau Bagan &amp; Bracket.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-cat-name">Nama Jenjang / Divisi</Label>
              <Input
                id="edit-cat-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            {bracketEnabled ? (
              <div className="space-y-2">
                <Label>Format Lomba</Label>
                <div className="grid gap-2">
                  <button
                    type="button"
                    onClick={() => setEditFormat("RUBRIC")}
                    className={
                      editFormat === "RUBRIC"
                        ? "flex items-start gap-3 rounded-lg border-2 border-[#2B468B] bg-[#EEF2FA]/60 p-3 text-left"
                        : "flex items-start gap-3 rounded-lg border bg-white p-3 text-left hover:bg-muted/40"
                    }
                  >
                    <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-[#2B468B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#2B2F36]">
                        Rubrik &amp; Nilai (Rubrikasi)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Penilaian kriteria/sub-kriteria oleh juri, penalti, dan
                        peringkat otomatis.
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditFormat("BRACKET")}
                    className={
                      editFormat === "BRACKET"
                        ? "flex items-start gap-3 rounded-lg border-2 border-[#2B468B] bg-[#EEF2FA]/60 p-3 text-left"
                        : "flex items-start gap-3 rounded-lg border bg-white p-3 text-left hover:bg-muted/40"
                    }
                  >
                    <GitFork className="mt-0.5 size-4 shrink-0 text-[#2B468B]" />
                    <div>
                      <p className="text-sm font-semibold text-[#2B2F36]">
                        Bracket / Turnamen
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Laga duel Tim A vs Tim B (Gugur Langsung, Liga
                        Round-Robin, atau Fase Grup → Gugur).
                      </p>
                    </div>
                  </button>
                </div>
                {editFormat === "BRACKET" ? (
                  <div className="space-y-1.5 pt-2">
                    <Label>Mode Turnamen</Label>
                    <div className="grid gap-1.5">
                      {TOURNAMENT_FORMAT_OPTIONS.map((opt) => {
                        const active = editTournamentFormat === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setEditTournamentFormat(opt.value)}
                            disabled={isPending}
                            className={
                              active
                                ? "flex items-center justify-between gap-2 rounded-md border-2 border-[#2B468B] bg-[#EEF2FA]/70 px-3 py-2 text-left"
                                : "flex items-center justify-between gap-2 rounded-md border bg-white px-3 py-2 text-left hover:bg-muted/40"
                            }
                          >
                            <div>
                              <p className="text-xs font-semibold text-[#2B2F36]">
                                {opt.badgeLabel}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {opt.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditingCategory(null)}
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

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Jenjang?"
        description={
          <>
            Jenjang <strong>{deleteTarget?.name}</strong> beserta konfigurasi
            rubriknya akan dihapus permanen.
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
