"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  addParticipantAction,
  deleteParticipantAction,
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
import { generateParticipantCode } from "@/core/participants";

export interface ParticipantListItem {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  categoryName: string;
  scoreCount: number;
}

export interface ParticipantCategoryOption {
  id: string;
  name: string;
}

export function ParticipantManager({
  eventId,
  categories,
  participants,
}: {
  eventId: string;
  categories: ParticipantCategoryOption[];
  participants: ParticipantListItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [code, setCode] = useState(() =>
    generateParticipantCode(participants.length + 1)
  );
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [filterCategoryId, setFilterCategoryId] = useState<string>("ALL");
  const [deleteTarget, setDeleteTarget] = useState<ParticipantListItem | null>(
    null
  );
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const effectiveCategoryId =
    categories.some((c) => c.id === categoryId)
      ? categoryId
      : (categories[0]?.id ?? "");

  const visibleParticipants =
    filterCategoryId === "ALL"
      ? participants
      : participants.filter((p) => p.categoryId === filterCategoryId);

  function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await addParticipantAction(eventId, {
        name,
        code,
        categoryId: effectiveCategoryId,
      });
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }

      setName("");
      setCode(generateParticipantCode(participants.length + 2));
      setMessage({ type: "success", text: "Peserta berhasil ditambahkan." });
      router.refresh();
    });
  }

  function handleDelete(participant: ParticipantListItem) {
    setDeleteTarget(participant);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const participant = deleteTarget;
    setMessage(null);
    startTransition(async () => {
      const result = await deleteParticipantAction(eventId, participant.id);
      setDeleteTarget(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({ type: "success", text: "Peserta dihapus." });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Peserta Lomba</CardTitle>
            <CardDescription>
              Setiap peserta wajib terdaftar pada satu jenjang/divisi. Di portal
              juri, peserta diurutkan &amp; dinilai berdasarkan{" "}
              <strong>No. Urut</strong> (nama sekolah disembunyikan).
            </CardDescription>
          </div>
          <Badge variant="secondary">{participants.length} peserta</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {categories.length === 0 ? (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            Tambahkan minimal 1 <strong>Jenjang / Divisi</strong> terlebih
            dahulu sebelum menambahkan peserta.
          </p>
        ) : (
          <form
            onSubmit={handleAdd}
            className="grid gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-[120px_160px_1fr_auto] sm:items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="participant-code">No. Urut</Label>
              <Input
                id="participant-code"
                placeholder="P-001"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                disabled={isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="participant-category">Jenjang</Label>
              <select
                id="participant-category"
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={isPending}
                required
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="participant-name">Nama Peserta / Tim</Label>
              <Input
                id="participant-name"
                placeholder="Contoh: Paskibra SMAN 1"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <Button type="submit" disabled={isPending} className="gap-1.5">
              <Plus className="size-4" />
              Tambah
            </Button>
          </form>
        )}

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

        {categories.length > 0 && participants.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={filterCategoryId === "ALL" ? "default" : "outline"}
              className="h-8"
              onClick={() => setFilterCategoryId("ALL")}
            >
              Semua ({participants.length})
            </Button>
            {categories.map((cat) => {
              const count = participants.filter(
                (p) => p.categoryId === cat.id
              ).length;
              return (
                <Button
                  key={cat.id}
                  type="button"
                  size="sm"
                  variant={filterCategoryId === cat.id ? "default" : "outline"}
                  className="h-8"
                  onClick={() => setFilterCategoryId(cat.id)}
                >
                  {cat.name} ({count})
                </Button>
              );
            })}
          </div>
        ) : null}

        {visibleParticipants.length === 0 ? (
          <p className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
            {participants.length === 0
              ? "Belum ada peserta terdaftar."
              : "Tidak ada peserta pada filter jenjang ini."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[110px]">Kode</TableHead>
                  <TableHead className="w-[140px]">Jenjang</TableHead>
                  <TableHead>Nama Peserta</TableHead>
                  <TableHead className="w-[120px] text-center">
                    Nilai Masuk
                  </TableHead>
                  <TableHead className="w-[70px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleParticipants.map((participant) => (
                  <TableRow key={participant.id}>
                    <TableCell className="font-mono text-xs font-medium">
                      {participant.code}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{participant.categoryName}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {participant.name}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary">{participant.scoreCount}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Hapus ${participant.name}`}
                        onClick={() => handleDelete(participant)}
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
        title="Hapus Peserta?"
        description={
          <>
            Peserta <strong>{deleteTarget?.name}</strong>{" "}
            {deleteTarget ? `(${deleteTarget.code})` : ""} beserta seluruh nilai
            yang sudah masuk untuk peserta ini akan dihapus permanen.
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
