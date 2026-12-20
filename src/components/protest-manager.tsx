"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Eye,
  Save,
  XCircle,
} from "lucide-react";
import {
  saveProtestSettingsAction,
  updateProtestTicketAction,
} from "@/app/events/[id]/ticketing/actions";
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
import { Textarea } from "@/components/ui/textarea";
import {
  PROTEST_CATEGORY_LABELS,
  PROTEST_STATUS_LABELS,
} from "@/modules/ticketing";

export interface ProtestTicketRow {
  id: string;
  category: string;
  message: string;
  evidenceUrl: string | null;
  status: string;
  officialResponse: string | null;
  resolvedAt: string | null;
  createdAt: string;
  participant: {
    id: string;
    code: string;
    name: string;
    categoryName: string;
  };
}

export interface ProtestManagerProps {
  eventId: string;
  initialSettings: {
    isProtestEnabled: boolean;
    protestDeadlineAt: string | null;
  };
  initialProtests: ProtestTicketRow[];
}

type ProtestStatus = "PENDING" | "IN_REVIEW" | "ACCEPTED" | "REJECTED";
type ProtestFilter = "ALL" | ProtestStatus;

function normalizeProtestStatus(status: string): ProtestStatus {
  if (
    status === "IN_REVIEW" ||
    status === "ACCEPTED" ||
    status === "REJECTED"
  ) {
    return status;
  }
  return "PENDING";
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "ACCEPTED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "REJECTED":
      return "border-[#FECACA] bg-[#FEF2F2] text-[#D6000D]";
    case "IN_REVIEW":
      return "border-blue-200 bg-blue-50 text-[#2B468B]";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

export function ProtestManager({
  eventId,
  initialSettings,
  initialProtests,
}: ProtestManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Settings bar state
  const [isProtestEnabled, setIsProtestEnabled] = useState(
    initialSettings.isProtestEnabled
  );
  const [deadlineLocal, setDeadlineLocal] = useState(
    toDatetimeLocalValue(initialSettings.protestDeadlineAt)
  );

  // Filter & detail dialog
  const [statusFilter, setStatusFilter] = useState<ProtestFilter>("ALL");
  const [selectedProtest, setSelectedProtest] =
    useState<ProtestTicketRow | null>(null);
  const [draftStatus, setDraftStatus] = useState<ProtestStatus>("PENDING");
  const [draftResponse, setDraftResponse] = useState("");

  const counts = useMemo(() => {
    let pending = 0;
    let inReview = 0;
    let accepted = 0;
    let rejected = 0;
    for (const p of initialProtests) {
      if (p.status === "PENDING") pending += 1;
      else if (p.status === "IN_REVIEW") inReview += 1;
      else if (p.status === "ACCEPTED") accepted += 1;
      else if (p.status === "REJECTED") rejected += 1;
    }
    return {
      all: initialProtests.length,
      pending,
      inReview,
      accepted,
      rejected,
    };
  }, [initialProtests]);

  const filteredProtests = useMemo(() => {
    if (statusFilter === "ALL") return initialProtests;
    return initialProtests.filter((p) => p.status === statusFilter);
  }, [initialProtests, statusFilter]);

  function openDetail(protest: ProtestTicketRow) {
    setSelectedProtest(protest);
    setDraftStatus(normalizeProtestStatus(protest.status));
    setDraftResponse(protest.officialResponse ?? "");
  }

  function handleSaveSettings() {
    setFeedback(null);
    const isoDeadline = deadlineLocal
      ? new Date(deadlineLocal).toISOString()
      : null;

    startTransition(async () => {
      const res = await saveProtestSettingsAction(eventId, {
        isProtestEnabled,
        protestDeadlineAt: isoDeadline,
      });
      if (!res?.ok) {
        setFeedback({
          type: "error",
          text: res?.error || "Gagal menyimpan pengaturan kotak protes.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: "Pengaturan kotak protes berhasil disimpan.",
      });
      router.refresh();
    });
  }

  function handleSaveDecision() {
    if (!selectedProtest) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await updateProtestTicketAction(eventId, selectedProtest.id, {
        status: draftStatus,
        officialResponse: draftResponse.trim(),
      });
      if (!res?.ok) {
        setFeedback({
          type: "error",
          text: res?.error || "Gagal menyimpan tanggapan protes.",
        });
        return;
      }
      setSelectedProtest(null);
      setFeedback({
        type: "success",
        text: "Status dan tanggapan resmi berhasil diperbarui.",
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Feedback banner */}
      {feedback ? (
        <div
          className={
            feedback.type === "success"
              ? "flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#D6000D]"
          }
        >
          <span className="flex items-center gap-2 font-medium">
            {feedback.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <XCircle className="size-4 shrink-0" />
            )}
            {feedback.text}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setFeedback(null)}
          >
            Tutup
          </Button>
        </div>
      ) : null}

      {/* Settings bar */}
      <Card className="bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-base text-[#2B2F36]">
            Pengaturan Kotak Protes
          </CardTitle>
          <CardDescription>
            Peserta dapat mengajukan protes melalui halaman link rekap pribadi
            masing-masing sebelum batas waktu berakhir.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5 rounded-lg border bg-[#F8FAFC] px-3 py-2.5">
                <Checkbox
                  id="isProtestEnabled"
                  checked={isProtestEnabled}
                  onCheckedChange={(checked) =>
                    setIsProtestEnabled(Boolean(checked))
                  }
                />
                <Label
                  htmlFor="isProtestEnabled"
                  className="cursor-pointer font-semibold text-[#2B2F36]"
                >
                  Aktifkan Kotak Protes
                </Label>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="protestDeadlineAt"
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <Clock className="size-3.5" />
                  Batas Waktu Pengajuan (opsional)
                </Label>
                <Input
                  id="protestDeadlineAt"
                  type="datetime-local"
                  value={deadlineLocal}
                  onChange={(e) => setDeadlineLocal(e.target.value)}
                  className="w-full sm:w-60"
                />
              </div>
            </div>

            <Button
              type="button"
              disabled={isPending}
              onClick={handleSaveSettings}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Save className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Queue */}
      <Card className="bg-white">
        <CardHeader className="space-y-3">
          <div>
            <CardTitle className="text-base text-[#2B2F36]">
              Antrean Protes Masuk
            </CardTitle>
            <CardDescription>
              Klik <strong>Tinjau</strong> untuk melihat pesan lengkap, bukti
              lampiran, dan mengirimkan tanggapan resmi panitia.
            </CardDescription>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "ALL", label: `Semua (${counts.all})` },
                { key: "PENDING", label: `Menunggu (${counts.pending})` },
                { key: "IN_REVIEW", label: `Ditinjau (${counts.inReview})` },
                { key: "ACCEPTED", label: `Diterima (${counts.accepted})` },
                { key: "REJECTED", label: `Ditolak (${counts.rejected})` },
              ] as const
            ).map((item) => (
              <Button
                key={item.key}
                type="button"
                size="sm"
                variant={statusFilter === item.key ? "default" : "outline"}
                className={
                  statusFilter === item.key
                    ? "bg-[#2B468B] text-white hover:bg-[#233A73]"
                    : "bg-white"
                }
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {filteredProtests.length === 0 ? (
            <div className="rounded-xl border border-dashed bg-[#F8FAFC] p-8 text-center text-sm text-muted-foreground">
              Belum ada pengajuan protes pada filter ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Peserta</TableHead>
                    <TableHead>Kategori</TableHead>
                    <TableHead>Ringkasan Pesan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProtests.map((protest) => (
                    <TableRow key={protest.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(protest.createdAt)}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-[#2B2F36]">
                          <span className="mr-1.5 font-mono text-xs text-[#2B468B]">
                            {protest.participant.code}
                          </span>
                          {protest.participant.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {protest.participant.categoryName}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {PROTEST_CATEGORY_LABELS[protest.category] ??
                          protest.category}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="line-clamp-2 text-xs text-[#2B2F36]">
                          {protest.message}
                        </p>
                        {protest.evidenceUrl ? (
                          <Badge
                            variant="outline"
                            className="mt-1 text-[10px] text-[#2B468B]"
                          >
                            Ada Lampiran Bukti
                          </Badge>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={getStatusBadgeClass(protest.status)}
                        >
                          {PROTEST_STATUS_LABELS[protest.status] ??
                            protest.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-1"
                          onClick={() => openDetail(protest)}
                        >
                          <Eye className="size-3.5" />
                          Tinjau
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail & Response Dialog */}
      <Dialog
        open={Boolean(selectedProtest)}
        onOpenChange={(open) => {
          if (!open) setSelectedProtest(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#2B2F36]">
              Detail Protes — {selectedProtest?.participant.code}{" "}
              {selectedProtest?.participant.name}
            </DialogTitle>
            <DialogDescription>
              {selectedProtest?.participant.categoryName} ·{" "}
              {selectedProtest
                ? PROTEST_CATEGORY_LABELS[selectedProtest.category] ??
                  selectedProtest.category
                : ""}{" "}
              ·{" "}
              {selectedProtest
                ? formatDateTime(selectedProtest.createdAt)
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedProtest ? (
            <div className="space-y-4">
              <div className="rounded-xl border bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  Pesan Peserta
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#2B2F36]">
                  {selectedProtest.message}
                </p>
              </div>

              {selectedProtest.evidenceUrl ? (
                <div className="space-y-1.5">
                  <Label>Lampiran Bukti</Label>
                  <div className="overflow-hidden rounded-xl border bg-[#F8FAFC] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedProtest.evidenceUrl}
                      alt="Bukti protes peserta"
                      className="mx-auto max-h-64 w-auto rounded-lg object-contain"
                    />
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="protest-status">Status Keputusan</Label>
                <select
                  id="protest-status"
                  value={draftStatus}
                  onChange={(e) =>
                    setDraftStatus(normalizeProtestStatus(e.target.value))
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B468B]"
                >
                  <option value="PENDING">Menunggu</option>
                  <option value="IN_REVIEW">Sedang Ditinjau</option>
                  <option value="ACCEPTED">Diterima</option>
                  <option value="REJECTED">Ditolak</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="protest-response">
                  Tanggapan Resmi Panitia
                </Label>
                <Textarea
                  id="protest-response"
                  rows={4}
                  placeholder="Tuliskan penjelasan hasil pemeriksaan atau tindak lanjut panitia..."
                  value={draftResponse}
                  onChange={(e) => setDraftResponse(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setSelectedProtest(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleSaveDecision}
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Save className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan Tanggapan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
