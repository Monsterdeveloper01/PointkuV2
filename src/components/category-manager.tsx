"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Plus, Trash2 } from "lucide-react";
import {
  addCategoryAction,
  deleteCategoryAction,
} from "@/app/events/[id]/actions";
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
import { Label } from "@/components/ui/label";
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
  participantCount: number;
  rubricItemCount: number;
}

const PRESET_CATEGORIES = ["SD", "SMP", "SMA/SMK", "Umum"];

export function CategoryManager({
  eventId,
  rubricEnabled,
  categories,
}: {
  eventId: string;
  rubricEnabled: boolean;
  categories: CategoryListItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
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
      const result = await addCategoryAction(eventId, { name: categoryName });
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

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    addByName(name);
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
                  <TableHead className="w-[120px] text-center">
                    Peserta
                  </TableHead>
                  {rubricEnabled ? (
                    <TableHead className="w-[170px] text-center">
                      Sub-Kriteria Rubrik
                    </TableHead>
                  ) : null}
                  <TableHead className="w-[160px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline">{cat.participantCount}</Badge>
                    </TableCell>
                    {rubricEnabled ? (
                      <TableCell className="text-center">
                        <Badge
                          variant={
                            cat.rubricItemCount > 0 ? "secondary" : "outline"
                          }
                        >
                          {cat.rubricItemCount} item
                        </Badge>
                      </TableCell>
                    ) : null}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {rubricEnabled ? (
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
