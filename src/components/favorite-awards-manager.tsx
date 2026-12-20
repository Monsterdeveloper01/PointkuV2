"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  Heart,
  Plus,
  Save,
  ThumbsUp,
  Ticket,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  createFavoriteCategoryAction,
  deleteFavoriteCategoryAction,
  saveFavoriteEntriesAction,
} from "@/app/events/[id]/favorites/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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

export interface FavoriteParticipantOption {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName: string;
}

export interface FavoriteCategoryItem {
  id: string;
  name: string;
  sourceType: "IG_MANUAL" | "TICKET_SUPPORTER";
  categoryId: string | null;
  rankEnd: number;
  closedAtIso: string | null;
  entries: {
    participantId: string;
    count: number;
    postUrl: string | null;
  }[];
}

export interface SupporterLeaderboardEntry {
  participantId: string;
  code: string;
  name: string;
  categoryName: string;
  ticketCount: number;
}

interface RankedRow {
  participantId: string;
  code: string;
  name: string;
  categoryName: string;
  count: number;
  postUrl?: string | null;
  rank: number;
  isTie: boolean;
}

function computeRankedRows(
  rows: Omit<RankedRow, "rank" | "isTie">[],
  rankEnd: number
): RankedRow[] {
  const positive = rows
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));

  const ranked: RankedRow[] = [];
  for (let i = 0; i < positive.length; i++) {
    const prev = ranked[i - 1];
    const rank = prev && prev.count === positive[i].count ? prev.rank : i + 1;
    if (rank > rankEnd) break;
    const isTie =
      (i > 0 && positive[i - 1].count === positive[i].count) ||
      (i + 1 < positive.length && positive[i + 1].count === positive[i].count);
    ranked.push({ ...positive[i], rank, isTie });
  }
  return ranked;
}

export function FavoriteAwardsManager({
  eventId,
  categories,
  participants,
  favoriteCategories,
  supporterLeaderboard,
  ticketingVoteEnabled,
}: {
  eventId: string;
  categories: { id: string; name: string }[];
  participants: FavoriteParticipantOption[];
  favoriteCategories: FavoriteCategoryItem[];
  supporterLeaderboard: SupporterLeaderboardEntry[];
  ticketingVoteEnabled: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [newName, setNewName] = useState("");
  const [newSource, setNewSource] = useState<"IG_MANUAL" | "TICKET_SUPPORTER">(
    "IG_MANUAL"
  );
  const [newCatId, setNewCatId] = useState<string>("");
  const [newRankEnd, setNewRankEnd] = useState("3");

  const [deleteTarget, setDeleteTarget] =
    useState<FavoriteCategoryItem | null>(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Per-category draft entries for IG_MANUAL
  const [drafts, setDrafts] = useState<
    Record<string, Record<string, { count: string; postUrl: string }>>
  >({});

  const hasSupporterCategory = favoriteCategories.some(
    (fc) => fc.sourceType === "TICKET_SUPPORTER"
  );

  function getEntryDraft(favId: string, participantId: string, fc: FavoriteCategoryItem) {
    const local = drafts[favId]?.[participantId];
    if (local) return local;
    const saved = fc.entries.find((e) => e.participantId === participantId);
    return {
      count: saved ? String(saved.count) : "",
      postUrl: saved?.postUrl ?? "",
    };
  }

  function setEntryDraft(
    favId: string,
    participantId: string,
    fc: FavoriteCategoryItem,
    patch: Partial<{ count: string; postUrl: string }>
  ) {
    setDrafts((prev) => {
      const current = prev[favId]?.[participantId] ?? (() => {
        const saved = fc.entries.find((e) => e.participantId === participantId);
        return {
          count: saved ? String(saved.count) : "",
          postUrl: saved?.postUrl ?? "",
        };
      })();
      return {
        ...prev,
        [favId]: {
          ...(prev[favId] ?? {}),
          [participantId]: { ...current, ...patch },
        },
      };
    });
  }

  function handleQuickCreate(
    presetName: string,
    sourceType: "IG_MANUAL" | "TICKET_SUPPORTER"
  ) {
    setMessage(null);
    startTransition(async () => {
      const res = await createFavoriteCategoryAction(eventId, {
        name: presetName,
        sourceType,
        categoryId: null,
        rankEnd: 3,
      });
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Kategori "${presetName}" berhasil ditambahkan.`,
      });
      router.refresh();
    });
  }

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await createFavoriteCategoryAction(eventId, {
        name: newName,
        sourceType: newSource,
        categoryId: newCatId || null,
        rankEnd: Number(newRankEnd) || 3,
      });
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setNewName("");
      setNewRankEnd("3");
      setMessage({
        type: "success",
        text: "Kategori favorit baru berhasil dibuat.",
      });
      router.refresh();
    });
  }

  function handleSaveEntries(fc: FavoriteCategoryItem) {
    const scopeParticipants = fc.categoryId
      ? participants.filter((p) => p.categoryId === fc.categoryId)
      : participants;

    const payload = scopeParticipants.map((p) => {
      const d = getEntryDraft(fc.id, p.id, fc);
      return {
        participantId: p.id,
        count: Math.max(0, Math.floor(Number(d.count) || 0)),
        postUrl: d.postUrl.trim() || null,
      };
    });

    setMessage(null);
    startTransition(async () => {
      const res = await saveFavoriteEntriesAction(eventId, fc.id, payload);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Data ${fc.name} berhasil disimpan (${res.savedCount} peserta).`,
      });
      router.refresh();
    });
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setMessage(null);
    startTransition(async () => {
      const res = await deleteFavoriteCategoryAction(eventId, target.id);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Kategori "${target.name}" berhasil dihapus.`,
      });
      router.refresh();
    });
  }

  const autoSupporterRows = useMemo(() => supporterLeaderboard, [supporterLeaderboard]);

  return (
    <Card className="border-[#2B468B]/20 bg-white">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg text-[#2B2F36]">
              <Heart className="size-5 text-[#D6000D]" />
              Kategori Favorit &amp; Suporter
            </CardTitle>
            <CardDescription>
              Kelola juara berbasis <strong>Like IG (input manual)</strong>{" "}
              seperti Pasukan Terfavorit &amp; Danton Terfavorit, sekaligus{" "}
              <strong>Best Supporter otomatis</strong> dari tiket lunas.
            </CardDescription>
          </div>
          {ticketingVoteEnabled ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${eventId}/ticketing`}>Kelola Tiket</Link>
            </Button>
          ) : null}
        </div>

        {/* 1-Click Presets */}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 bg-[#F8FAFC] text-xs"
            disabled={isPending}
            onClick={() => handleQuickCreate("Pasukan Terfavorit", "IG_MANUAL")}
          >
            <ThumbsUp className="size-3.5 text-[#D6000D]" />
            + Pasukan Terfavorit (IG)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 bg-[#F8FAFC] text-xs"
            disabled={isPending}
            onClick={() => handleQuickCreate("Danton Terfavorit", "IG_MANUAL")}
          >
            <ThumbsUp className="size-3.5 text-[#D6000D]" />
            + Danton Terfavorit (IG)
          </Button>
          {ticketingVoteEnabled && !hasSupporterCategory ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 bg-[#EEF2FA] text-xs text-[#2B468B]"
              disabled={isPending}
              onClick={() =>
                handleQuickCreate("Best Supporter", "TICKET_SUPPORTER")
              }
            >
              <Ticket className="size-3.5" />
              + Best Supporter (Otomatis Tiket)
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {message ? (
          <div
            role={message.type === "error" ? "alert" : "status"}
            className={
              message.type === "error"
                ? "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#D6000D]"
                : "flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
            }
          >
            {message.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : null}
            <span>{message.text}</span>
          </div>
        ) : null}

        {/* Create Custom Favorite Category Form */}
        <form
          onSubmit={handleCreate}
          className="grid gap-3 rounded-xl border bg-[#F8FAFC] p-4 sm:grid-cols-12 sm:items-end"
        >
          <div className="space-y-1 sm:col-span-4">
            <Label htmlFor="fav-name" className="text-xs">
              Nama Kategori Favorit
            </Label>
            <Input
              id="fav-name"
              placeholder="Contoh: Kostum Terfavorit"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={isPending}
              className="bg-white"
              required
            />
          </div>

          <div className="space-y-1 sm:col-span-3">
            <Label htmlFor="fav-source" className="text-xs">
              Sumber Nilai
            </Label>
            <select
              id="fav-source"
              value={newSource}
              onChange={(e) =>
                setNewSource(
                  e.target.value === "TICKET_SUPPORTER"
                    ? "TICKET_SUPPORTER"
                    : "IG_MANUAL"
                )
              }
              disabled={isPending}
              className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-xs outline-none focus:border-[#2B468B]"
            >
              <option value="IG_MANUAL">Like IG / Input Manual</option>
              <option value="TICKET_SUPPORTER">
                Tiket Suporter (Otomatis)
              </option>
            </select>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="fav-cat" className="text-xs">
              Jenjang
            </Label>
            <select
              id="fav-cat"
              value={newCatId}
              onChange={(e) => setNewCatId(e.target.value)}
              disabled={isPending}
              className="flex h-9 w-full rounded-md border border-input bg-white px-3 text-xs outline-none focus:border-[#2B468B]"
            >
              <option value="">Semua Jenjang</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1 sm:col-span-1">
            <Label htmlFor="fav-rank" className="text-xs">
              Top
            </Label>
            <Input
              id="fav-rank"
              type="number"
              min={1}
              max={20}
              value={newRankEnd}
              onChange={(e) => setNewRankEnd(e.target.value)}
              disabled={isPending}
              className="bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              disabled={isPending}
              className="h-9 w-full gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Plus className="size-4" />
              Tambah
            </Button>
          </div>
        </form>

        {/* Automatic Supporter Leaderboard Card (always shown when ticketing vote enabled and no custom TICKET_SUPPORTER card yet) */}
        {ticketingVoteEnabled && !hasSupporterCategory ? (
          <div className="space-y-3 rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA]/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-[#D6000D]" />
                <h3 className="text-sm font-bold text-[#2B2F36]">
                  Klasemen Suporter Terbanyak
                </h3>
                <Badge className="bg-[#2B468B] text-[10px] text-white">
                  Otomatis dari Tiket
                </Badge>
              </div>
              <span className="text-xs text-muted-foreground">
                Tiket lunas (Aktif &amp; Sudah Digunakan)
              </span>
            </div>

            {autoSupporterRows.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Belum ada tiket lunas yang mendukung sekolah/tim tertentu.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Rank</TableHead>
                      <TableHead className="w-24">Kode</TableHead>
                      <TableHead>Sekolah / Tim</TableHead>
                      <TableHead>Jenjang</TableHead>
                      <TableHead className="text-right">Jumlah Tiket</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {autoSupporterRows.map((row, idx) => (
                      <TableRow key={row.participantId}>
                        <TableCell className="font-bold tabular-nums text-[#2B468B]">
                          #{idx + 1}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-semibold">
                          {row.code}
                        </TableCell>
                        <TableCell className="font-medium text-[#2B2F36]">
                          {row.name}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.categoryName}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge className="bg-[#2B468B] text-white tabular-nums">
                            {row.ticketCount} tiket
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        ) : null}

        {/* Configured Favorite Categories */}
        {favoriteCategories.length === 0 ? (
          <p className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
            Belum ada kategori favorit khusus (mis. Pasukan Terfavorit atau
            Danton Terfavorit). Klik tombol preset di atas untuk membuat cepat.
          </p>
        ) : (
          <div className="space-y-5">
            {favoriteCategories.map((fc) => {
              const scopeParticipants = fc.categoryId
                ? participants.filter((p) => p.categoryId === fc.categoryId)
                : participants;
              const catLabel = fc.categoryId
                ? categories.find((c) => c.id === fc.categoryId)?.name ?? "Jenjang"
                : "Semua Jenjang";

              if (fc.sourceType === "TICKET_SUPPORTER") {
                const filteredSupporters = fc.categoryId
                  ? autoSupporterRows.filter((r) => {
                      const p = participants.find(
                        (item) => item.id === r.participantId
                      );
                      return p?.categoryId === fc.categoryId;
                    })
                  : autoSupporterRows;
                const ranked = computeRankedRows(
                  filteredSupporters.map((r) => ({
                    participantId: r.participantId,
                    code: r.code,
                    name: r.name,
                    categoryName: r.categoryName,
                    count: r.ticketCount,
                  })),
                  fc.rankEnd
                );

                return (
                  <div
                    key={fc.id}
                    className="space-y-3 rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA]/30 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Trophy className="size-4 text-[#D6000D]" />
                        <h3 className="text-sm font-bold text-[#2B2F36]">
                          {fc.name}
                        </h3>
                        <Badge className="bg-[#2B468B] text-[10px] text-white">
                          Otomatis Tiket
                        </Badge>
                        <Badge variant="outline" className="bg-white text-[10px]">
                          {catLabel} · Top {fc.rankEnd}
                        </Badge>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-[#D6000D]"
                        onClick={() => setDeleteTarget(fc)}
                        aria-label={`Hapus ${fc.name}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>

                    {ranked.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Belum ada tiket lunas untuk kategori ini.
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border bg-white">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-16">Rank</TableHead>
                              <TableHead className="w-24">Kode</TableHead>
                              <TableHead>Sekolah / Tim</TableHead>
                              <TableHead>Jenjang</TableHead>
                              <TableHead className="text-right">
                                Jumlah Tiket
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {ranked.map((row) => (
                              <TableRow key={row.participantId}>
                                <TableCell className="font-bold tabular-nums text-[#2B468B]">
                                  #{row.rank}{" "}
                                  {row.isTie ? (
                                    <Badge
                                      variant="secondary"
                                      className="ml-1 text-[9px]"
                                    >
                                      Seri
                                    </Badge>
                                  ) : null}
                                </TableCell>
                                <TableCell className="font-mono text-xs font-semibold">
                                  {row.code}
                                </TableCell>
                                <TableCell className="font-medium text-[#2B2F36]">
                                  {row.name}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {row.categoryName}
                                </TableCell>
                                <TableCell className="text-right">
                                  <Badge className="bg-[#2B468B] text-white tabular-nums">
                                    {row.count} tiket
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                );
              }

              // IG_MANUAL category
              const previewRanked = computeRankedRows(
                scopeParticipants.map((p) => {
                  const d = getEntryDraft(fc.id, p.id, fc);
                  return {
                    participantId: p.id,
                    code: p.code,
                    name: p.name,
                    categoryName: p.categoryName,
                    count: Math.max(0, Math.floor(Number(d.count) || 0)),
                    postUrl: d.postUrl.trim() || null,
                  };
                }),
                fc.rankEnd
              );

              return (
                <div
                  key={fc.id}
                  className="space-y-4 rounded-xl border bg-[#F8FAFC]/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ThumbsUp className="size-4 text-[#D6000D]" />
                      <h3 className="text-sm font-bold text-[#2B2F36]">
                        {fc.name}
                      </h3>
                      <Badge variant="outline" className="bg-white text-[10px]">
                        Like IG / Manual · {catLabel} · Top {fc.rankEnd}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleSaveEntries(fc)}
                        className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                      >
                        <Save className="size-3.5" />
                        Simpan Nilai
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-[#D6000D]"
                        onClick={() => setDeleteTarget(fc)}
                        aria-label={`Hapus ${fc.name}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Live Winner Preview */}
                  {previewRanked.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-3">
                      {previewRanked.map((w) => (
                        <div
                          key={w.participantId}
                          className="flex items-center justify-between rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#2B468B]">
                              {fc.name} {w.rank}
                              {w.isTie ? " (Seri)" : ""}
                            </p>
                            <p className="truncate font-medium text-[#2B2F36]">
                              {w.code} — {w.name}
                            </p>
                          </div>
                          <Badge className="shrink-0 bg-[#D6000D] text-white tabular-nums">
                            {w.count.toLocaleString("id-ID")}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* Fast Bulk Input Table */}
                  {scopeParticipants.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Belum ada peserta pada jenjang ini.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border bg-white">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-24">Kode</TableHead>
                            <TableHead>Sekolah / Tim</TableHead>
                            <TableHead className="w-32">Jumlah Like</TableHead>
                            <TableHead>Link Postingan IG (Opsional)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {scopeParticipants.map((p) => {
                            const draft = getEntryDraft(fc.id, p.id, fc);
                            return (
                              <TableRow key={p.id}>
                                <TableCell className="font-mono text-xs font-semibold">
                                  {p.code}
                                </TableCell>
                                <TableCell>
                                  <p className="text-sm font-medium text-[#2B2F36]">
                                    {p.name}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {p.categoryName}
                                  </p>
                                </TableCell>
                                <TableCell>
                                  <Input
                                    type="number"
                                    min={0}
                                    placeholder="0"
                                    value={draft.count}
                                    onChange={(e) =>
                                      setEntryDraft(fc.id, p.id, fc, {
                                        count: e.target.value,
                                      })
                                    }
                                    className="h-8 w-28 tabular-nums"
                                  />
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-1.5">
                                    <Input
                                      type="url"
                                      placeholder="https://instagram.com/p/..."
                                      value={draft.postUrl}
                                      onChange={(e) =>
                                        setEntryDraft(fc.id, p.id, fc, {
                                          postUrl: e.target.value,
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                    {draft.postUrl &&
                                    /^https?:\/\//i.test(draft.postUrl) ? (
                                      <a
                                        href={draft.postUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="shrink-0 rounded-md p-1.5 text-[#2B468B] hover:bg-[#EEF2FA]"
                                        title="Buka postingan"
                                      >
                                        <ExternalLink className="size-3.5" />
                                      </a>
                                    ) : null}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Hapus Kategori Favorit?"
        description={`Yakin ingin menghapus "${deleteTarget?.name ?? ""}" beserta seluruh data nilai like di dalamnya?`}
        confirmLabel="Hapus Kategori"
        destructive
        loading={isPending}
        onConfirm={handleDeleteConfirm}
      />
    </Card>
  );
}
