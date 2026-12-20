"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  backfillParticipantRecapTokensAction,
  regenerateParticipantRecapTokenAction,
  updateRecapSettingsAction,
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
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface RecapParticipantItem {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  categoryName: string;
  recapToken: string | null;
}

export interface RecapCategoryOption {
  id: string;
  name: string;
}

function getRecapUrl(token: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://pointku.my.id";
  return `${origin}/rekap/${encodeURIComponent(token)}`;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function RecapLinkManager({
  eventId,
  eventTitle,
  initialSettings,
  categories,
  participants,
}: {
  eventId: string;
  eventTitle: string;
  initialSettings: {
    isRecapLinkEnabled: boolean;
    showJudgeNamesInRecap: boolean;
    showJudgeNotesInRecap: boolean;
  };
  categories: RecapCategoryOption[];
  participants: RecapParticipantItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [isEnabled, setIsEnabled] = useState(
    initialSettings.isRecapLinkEnabled
  );
  const [showJudgeNames, setShowJudgeNames] = useState(
    initialSettings.showJudgeNamesInRecap
  );
  const [showJudgeNotes, setShowJudgeNotes] = useState(
    initialSettings.showJudgeNotesInRecap
  );

  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [regenerateTarget, setRegenerateTarget] =
    useState<RecapParticipantItem | null>(null);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const missingTokenCount = participants.filter((p) => !p.recapToken).length;

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return participants.filter((p) => {
      if (categoryFilter !== "ALL" && p.categoryId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [participants, categoryFilter, searchQuery]);

  function saveSettings(next: {
    isRecapLinkEnabled: boolean;
    showJudgeNamesInRecap: boolean;
    showJudgeNotesInRecap: boolean;
  }) {
    setIsEnabled(next.isRecapLinkEnabled);
    setShowJudgeNames(next.showJudgeNamesInRecap);
    setShowJudgeNotes(next.showJudgeNotesInRecap);
    setMessage(null);

    startTransition(async () => {
      const result = await updateRecapSettingsAction(eventId, next);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        setIsEnabled(initialSettings.isRecapLinkEnabled);
        setShowJudgeNames(initialSettings.showJudgeNamesInRecap);
        setShowJudgeNotes(initialSettings.showJudgeNotesInRecap);
        return;
      }
      setMessage({
        type: "success",
        text: "Pengaturan link rekapitulasi disimpan.",
      });
      router.refresh();
    });
  }

  function handleBackfill() {
    setMessage(null);
    startTransition(async () => {
      const result = await backfillParticipantRecapTokensAction(eventId);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text:
          result.generatedCount > 0
            ? `${result.generatedCount} token peserta berhasil dibuat.`
            : "Seluruh peserta sudah memiliki token link rekapitulasi.",
      });
      router.refresh();
    });
  }

  function handleConfirmRegenerate() {
    if (!regenerateTarget) return;
    const target = regenerateTarget;
    setMessage(null);
    startTransition(async () => {
      const result = await regenerateParticipantRecapTokenAction(
        eventId,
        target.id
      );
      setRegenerateTarget(null);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Token baru untuk "${target.name}" dibuat. Link lama otomatis tidak berlaku.`,
      });
      router.refresh();
    });
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => {
        setCopiedId((cur) => (cur === key ? null : cur));
      }, 1800);
    } catch {
      setMessage({
        type: "error",
        text: "Browser menolak akses clipboard. Silakan salin manual.",
      });
    }
  }

  function handleExportCsv() {
    const header = [
      "No",
      "Kode / No. Urut",
      "Nama Tim / Sekolah",
      "Jenjang",
      "URL Rekap Privat",
    ];
    const rows = filteredParticipants.map((p, idx) => [
      String(idx + 1),
      p.code,
      p.name,
      p.categoryName,
      p.recapToken ? getRecapUrl(p.recapToken) : "(Belum ada token)",
    ]);

    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((line) => line.map((cell) => escapeCsvCell(cell)).join(","))
        .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `link-rekap-${eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Global Control Settings */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ShieldCheck className="size-5 text-[#2B468B]" />
                Pengaturan Link Rekap Privat
              </CardTitle>
              <CardDescription>
                Setiap peserta memiliki URL acak unik yang tidak bisa ditebak.
                Kontrol akses dan visibilitas data juri di sini.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className={
                isEnabled
                  ? "border-emerald-500/40 bg-emerald-50 text-emerald-700"
                  : "border-amber-500/40 bg-amber-50 text-amber-700"
              }
            >
              {isEnabled ? "Akses Dibuka" : "Akses Ditutup"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            <label
              htmlFor="recap-enable-toggle"
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-[#F8FAFC] p-3"
            >
              <Checkbox
                id="recap-enable-toggle"
                checked={isEnabled}
                onCheckedChange={(checked) =>
                  saveSettings({
                    isRecapLinkEnabled: checked === true,
                    showJudgeNamesInRecap: showJudgeNames,
                    showJudgeNotesInRecap: showJudgeNotes,
                  })
                }
                disabled={isPending}
              />
              <div>
                <p className="text-sm font-semibold text-[#2B2F36]">
                  Aktifkan Link Rekap
                </p>
                <p className="text-xs text-muted-foreground">
                  Saklar utama untuk membuka/menutup semua link rekap event ini.
                </p>
              </div>
            </label>

            <label
              htmlFor="recap-judge-names"
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-[#F8FAFC] p-3"
            >
              <Checkbox
                id="recap-judge-names"
                checked={showJudgeNames}
                onCheckedChange={(checked) =>
                  saveSettings({
                    isRecapLinkEnabled: isEnabled,
                    showJudgeNamesInRecap: checked === true,
                    showJudgeNotesInRecap: showJudgeNotes,
                  })
                }
                disabled={isPending}
              />
              <div>
                <p className="text-sm font-semibold text-[#2B2F36]">
                  Tampilkan Nama Juri
                </p>
                <p className="text-xs text-muted-foreground">
                  Jika dimatikan, tampil sebagai Juri 1, Juri 2, dst.
                </p>
              </div>
            </label>

            <label
              htmlFor="recap-judge-notes"
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-[#F8FAFC] p-3"
            >
              <Checkbox
                id="recap-judge-notes"
                checked={showJudgeNotes}
                onCheckedChange={(checked) =>
                  saveSettings({
                    isRecapLinkEnabled: isEnabled,
                    showJudgeNamesInRecap: showJudgeNames,
                    showJudgeNotesInRecap: checked === true,
                  })
                }
                disabled={isPending}
              />
              <div>
                <p className="text-sm font-semibold text-[#2B2F36]">
                  Tampilkan Catatan Juri
                </p>
                <p className="text-xs text-muted-foreground">
                  Sertakan evaluasi/masukan tertulis dari tiap juri.
                </p>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            <Button
              type="button"
              variant={missingTokenCount > 0 ? "default" : "outline"}
              size="sm"
              className={
                missingTokenCount > 0
                  ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  : "gap-1.5"
              }
              disabled={isPending}
              onClick={handleBackfill}
            >
              <Sparkles className="size-4" />
              {missingTokenCount > 0
                ? `Generate Token (${missingTokenCount} peserta)`
                : "Generate Token untuk Semua Peserta"}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 bg-white"
              disabled={filteredParticipants.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="size-4 text-emerald-700" />
              Export Daftar Link (CSV)
            </Button>
          </div>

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
        </CardContent>
      </Card>

      {/* Participant Links Table */}
      <Card>
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="size-4 text-[#2B468B]" />
              Daftar Link Rekap per Peserta
            </CardTitle>
            <Badge variant="secondary" className="tabular-nums">
              {filteredParticipants.length} / {participants.length} peserta
            </Badge>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari nama sekolah atau no. urut..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={categoryFilter === "ALL" ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => setCategoryFilter("ALL")}
              >
                Semua Jenjang
              </Button>
              {categories.map((cat) => (
                <Button
                  key={cat.id}
                  type="button"
                  size="sm"
                  variant={categoryFilter === cat.id ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setCategoryFilter(cat.id)}
                >
                  {cat.name}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {filteredParticipants.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              Tidak ada peserta yang sesuai filter.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">No. Urut</TableHead>
                    <TableHead>Nama Tim / Sekolah</TableHead>
                    <TableHead className="w-[110px]">Jenjang</TableHead>
                    <TableHead className="w-[160px]">Status Token</TableHead>
                    <TableHead className="w-[340px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParticipants.map((p) => {
                    const url = p.recapToken ? getRecapUrl(p.recapToken) : null;
                    const waText = url
                      ? `Halo PJ ${p.name}, berikut link resmi rekapitulasi nilai tim Anda di ${eventTitle}: ${url}`
                      : "";

                    return (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {p.code}
                        </TableCell>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {p.categoryName}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {p.recapToken ? (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/40 bg-emerald-50 font-mono text-[10px] text-emerald-700"
                            >
                              {p.recapToken.slice(0, 8)}…
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-amber-500/40 bg-amber-50 text-[10px] text-amber-700"
                            >
                              Belum dibuat
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {url ? (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 px-2 text-xs"
                                onClick={() => copyText(`link-${p.id}`, url)}
                              >
                                {copiedId === `link-${p.id}` ? (
                                  <Check className="size-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="size-3.5" />
                                )}
                                {copiedId === `link-${p.id}`
                                  ? "Tersalin"
                                  : "Salin Link"}
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 border-emerald-200 px-2 text-xs text-emerald-700 hover:bg-emerald-50"
                                onClick={() => copyText(`wa-${p.id}`, waText)}
                              >
                                {copiedId === `wa-${p.id}` ? (
                                  <Check className="size-3.5" />
                                ) : (
                                  <MessageSquare className="size-3.5" />
                                )}
                                {copiedId === `wa-${p.id}`
                                  ? "Disalin"
                                  : "Salin Pesan WA"}
                              </Button>

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7 text-amber-700 hover:bg-amber-50"
                                title="Buat token baru (batalkan link lama)"
                                aria-label={`Regenerate token ${p.name}`}
                                disabled={isPending}
                                onClick={() => setRegenerateTarget(p)}
                              >
                                <RefreshCw className="size-3.5" />
                              </Button>

                              <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="size-7 text-[#2B468B] hover:bg-[#EEF2FA]"
                                title="Preview halaman rekap"
                              >
                                <a
                                  href={`/rekap/${encodeURIComponent(p.recapToken!)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Preview rekap ${p.name}`}
                                >
                                  <ExternalLink className="size-3.5" />
                                </a>
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 text-xs"
                              disabled={isPending}
                              onClick={() => setRegenerateTarget(p)}
                            >
                              <Sparkles className="size-3.5" />
                              Buat Token
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={regenerateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRegenerateTarget(null);
        }}
        title={
          regenerateTarget?.recapToken
            ? "Perbarui Token Link Rekap?"
            : "Buat Token Link Rekap?"
        }
        description={
          regenerateTarget?.recapToken ? (
            <>
              Token baru akan dibuat untuk{" "}
              <strong>{regenerateTarget.name}</strong>.{" "}
              <strong>Link lama yang sudah pernah dikirim tidak akan bisa dibuka lagi.</strong>
            </>
          ) : (
            <>
              Buat token link rekapitulasi privat baru untuk{" "}
              <strong>{regenerateTarget?.name}</strong>?
            </>
          )
        }
        confirmLabel={
          regenerateTarget?.recapToken ? "Ya, Regenerate Token" : "Ya, Buat"
        }
        destructive={Boolean(regenerateTarget?.recapToken)}
        loading={isPending}
        onConfirm={handleConfirmRegenerate}
      />
    </div>
  );
}
