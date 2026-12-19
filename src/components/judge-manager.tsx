"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, UserCheck } from "lucide-react";
import {
  addJudgeAction,
  deleteJudgeAction,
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
import { Checkbox } from "@/components/ui/checkbox";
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

export interface JudgeListItem {
  id: string;
  name: string;
  categoryIds: string[];
}

export interface SimpleCategory {
  id: string;
  name: string;
}

export function JudgeManager({
  eventId,
  categories,
  judges,
}: {
  eventId: string;
  categories: SimpleCategory[];
  judges: JudgeListItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [allCategories, setAllCategories] = useState(true);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<JudgeListItem | null>(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  function toggleCategory(catId: string) {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    if (!allCategories && selectedCategoryIds.length === 0) {
      setMessage({
        type: "error",
        text: "Pilih minimal 1 jenjang atau centang 'Akses Semua Jenjang'.",
      });
      return;
    }

    startTransition(async () => {
      const result = await addJudgeAction(eventId, {
        name,
        categoryIds: allCategories ? [] : selectedCategoryIds,
      });

      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setName("");
      setAllCategories(true);
      setSelectedCategoryIds([]);
      setMessage({ type: "success", text: "Juri berhasil didaftarkan." });
      router.refresh();
    });
  }

  function handleDelete(judge: JudgeListItem) {
    setDeleteTarget(judge);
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
              Hanya nama yang terdaftar di sini yang dapat masuk ke portal{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">/juri</code>{" "}
              menggunakan PIN event.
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

          <div className="space-y-2">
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
                <div className="flex flex-wrap gap-3 pl-6 pt-1">
                  {categories.map((cat) => (
                    <label
                      key={cat.id}
                      htmlFor={`judge-cat-${cat.id}`}
                      className="flex cursor-pointer items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-sm"
                    >
                      <Checkbox
                        id={`judge-cat-${cat.id}`}
                        checked={selectedCategoryIds.includes(cat.id)}
                        onCheckedChange={() => toggleCategory(cat.id)}
                        disabled={isPending}
                      />
                      {cat.name}
                    </label>
                  ))}
                </div>
              )
            ) : null}
          </div>
        </form>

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
                  <TableHead>Akses Jenjang</TableHead>
                  <TableHead className="w-[80px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {judges.map((judge) => (
                  <TableRow key={judge.id}>
                    <TableCell className="font-medium">{judge.name}</TableCell>
                    <TableCell>
                      {judge.categoryIds.length === 0 ? (
                        <Badge variant="default">Semua Jenjang</Badge>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {judge.categoryIds.map((id) => (
                            <Badge key={id} variant="outline">
                              {categoryMap.get(id) ?? "Jenjang terhapus"}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Hapus juri ${judge.name}`}
                        onClick={() => handleDelete(judge)}
                        disabled={isPending}
                      >
                        <Trash2 className="size-4" />
                      </Button>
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
