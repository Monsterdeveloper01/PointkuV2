"use client";

import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  LogOut,
  XCircle,
} from "lucide-react";
import {
  adminLogoutAction,
  approveEventPaymentAction,
  rejectEventPaymentAction,
} from "@/app/pk-ops-9f4k2m7q/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/core/cart";
import {
  PAYMENT_BANK_INFO,
  getPaymentStatusLabel,
} from "@/core/payments/config";

export interface AdminEventPaymentRow {
  id: string;
  title: string;
  ownerName: string;
  ownerEmail: string;
  totalPrice: number;
  status: string;
  paymentStatus: string;
  paymentSenderName: string | null;
  paymentUploadedAt: string | null;
  paymentReviewedAt: string | null;
  paymentRejectReason: string | null;
  hasProof: boolean;
  moduleNames: string[];
  createdAt: string;
}

type FilterTab = "PENDING" | "APPROVED" | "REJECTED" | "UNPAID";

export function AdminPaymentsPanel({
  events,
  pendingAddonCount = 0,
}: {
  events: AdminEventPaymentRow[];
  pendingAddonCount?: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<FilterTab>("PENDING");
  const [previewEvent, setPreviewEvent] =
    useState<AdminEventPaymentRow | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<AdminEventPaymentRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const counts = useMemo(() => {
    const out = { PENDING: 0, APPROVED: 0, REJECTED: 0, UNPAID: 0 };
    for (const ev of events) {
      if (ev.paymentStatus === "PENDING") out.PENDING += 1;
      else if (ev.paymentStatus === "APPROVED") out.APPROVED += 1;
      else if (ev.paymentStatus === "REJECTED") out.REJECTED += 1;
      else out.UNPAID += 1;
    }
    return out;
  }, [events]);

  const filtered = useMemo(
    () =>
      events.filter((ev) => {
        if (tab === "UNPAID") {
          return (
            ev.paymentStatus !== "PENDING" &&
            ev.paymentStatus !== "APPROVED" &&
            ev.paymentStatus !== "REJECTED"
          );
        }
        return ev.paymentStatus === tab;
      }),
    [events, tab]
  );

  function handleApprove(ev: AdminEventPaymentRow) {
    setMessage(null);
    startTransition(async () => {
      const result = await approveEventPaymentAction(ev.id);
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setPreviewEvent(null);
      setMessage({
        type: "success",
        text: `Pembayaran "${ev.title}" disetujui. Event sekarang AKTIF.`,
      });
      router.refresh();
    });
  }

  function handleRejectSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rejectTarget) return;
    const target = rejectTarget;
    setMessage(null);
    startTransition(async () => {
      const result = await rejectEventPaymentAction(target.id, rejectReason);
      setRejectTarget(null);
      setRejectReason("");
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Pembayaran "${target.title}" ditolak.`,
      });
      router.refresh();
    });
  }

  function handleLogout() {
    startTransition(async () => {
      await adminLogoutAction();
      router.refresh();
    });
  }

  return (
    <div className="bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/brand/icon-favicon.png"
              alt="PointKu"
              width={28}
              height={28}
              className="size-7 rounded-md object-contain"
            />
            <span className="font-bold text-[#2B2F36]">
              Point<span className="text-[#2B468B]">Ku</span>
            </span>
            <Badge className="bg-[#2B468B] text-[10px] text-white">
              Admin Pembayaran
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="#addon-orders"
              className="hidden items-center gap-1.5 rounded-md border bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#2B2F36] transition-colors hover:bg-[#EEF2FA] hover:text-[#2B468B] sm:inline-flex"
            >
              Add-on
              <Badge
                variant={pendingAddonCount > 0 ? "default" : "outline"}
                className={
                  pendingAddonCount > 0
                    ? "bg-amber-500 text-[10px] tabular-nums text-white hover:bg-amber-500"
                    : "text-[10px] tabular-nums"
                }
              >
                {pendingAddonCount}
              </Badge>
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={handleLogout}
              disabled={isPending}
            >
              <LogOut className="size-4" />
              Keluar
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-8 pb-2 sm:px-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
              Verifikasi Bukti Pembayaran
            </h1>
            <p className="text-sm text-muted-foreground">
              Rekening penerima: <strong>{PAYMENT_BANK_INFO.bankName}</strong>{" "}
              <span className="font-mono">{PAYMENT_BANK_INFO.accountNumber}</span>{" "}
              a.n. <strong>{PAYMENT_BANK_INFO.accountHolder}</strong>
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "PENDING", label: "Menunggu Verifikasi" },
              { key: "APPROVED", label: "Disetujui" },
              { key: "REJECTED", label: "Ditolak" },
              { key: "UNPAID", label: "Belum Bayar" },
            ] as const
          ).map((item) => (
            <Button
              key={item.key}
              type="button"
              size="sm"
              variant={tab === item.key ? "default" : "outline"}
              className={
                tab === item.key
                  ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  : "gap-1.5 bg-white"
              }
              onClick={() => setTab(item.key)}
            >
              {item.label}
              <Badge
                variant={tab === item.key ? "secondary" : "outline"}
                className="text-[10px] tabular-nums"
              >
                {counts[item.key]}
              </Badge>
            </Button>
          ))}
        </div>

        {message ? (
          <p
            role={message.type === "error" ? "alert" : "status"}
            className={
              message.type === "error"
                ? "rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
                : "rounded-lg border border-emerald-500/40 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
            }
          >
            {message.text}
          </p>
        ) : null}

        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Tidak ada event pada tab ini.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((ev) => (
              <Card key={ev.id} className="bg-white">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">
                        {ev.title}
                      </CardTitle>
                      <CardDescription className="truncate text-xs">
                        {ev.ownerName} ({ev.ownerEmail})
                      </CardDescription>
                    </div>
                    <Badge
                      variant={
                        ev.paymentStatus === "APPROVED"
                          ? "default"
                          : ev.paymentStatus === "REJECTED"
                            ? "destructive"
                            : "secondary"
                      }
                      className={
                        ev.paymentStatus === "APPROVED"
                          ? "shrink-0 bg-emerald-600 text-white"
                          : "shrink-0"
                      }
                    >
                      {getPaymentStatusLabel(ev.paymentStatus)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2">
                    <span className="text-xs text-muted-foreground">
                      Total Tagihan
                    </span>
                    <span className="font-bold tabular-nums text-[#2B468B]">
                      {formatRupiah(ev.totalPrice)}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p>
                      <strong className="text-foreground">Modul:</strong>{" "}
                      {ev.moduleNames.join(", ") || "—"}
                    </p>
                    {ev.paymentSenderName ? (
                      <p>
                        <strong className="text-foreground">Pengirim:</strong>{" "}
                        {ev.paymentSenderName}
                      </p>
                    ) : null}
                    {ev.paymentUploadedAt ? (
                      <p>
                        <strong className="text-foreground">Upload:</strong>{" "}
                        {new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(ev.paymentUploadedAt))}
                      </p>
                    ) : null}
                    {ev.paymentRejectReason ? (
                      <p className="text-destructive">
                        <strong>Alasan ditolak:</strong>{" "}
                        {ev.paymentRejectReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {ev.hasProof ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setPreviewEvent(ev)}
                      >
                        <Eye className="size-3.5" />
                        Lihat Bukti
                      </Button>
                    ) : null}

                    {ev.paymentStatus !== "APPROVED" ? (
                      <Button
                        type="button"
                        size="sm"
                        className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                        onClick={() => handleApprove(ev)}
                        disabled={isPending}
                      >
                        <CheckCircle2 className="size-3.5" />
                        Approve &amp; Aktifkan
                      </Button>
                    ) : null}

                    {ev.paymentStatus === "PENDING" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => {
                          setRejectTarget(ev);
                          setRejectReason("");
                        }}
                        disabled={isPending}
                      >
                        <XCircle className="size-3.5" />
                        Tolak
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      {/* Proof Preview Dialog */}
      <Dialog
        open={Boolean(previewEvent)}
        onOpenChange={(open) => {
          if (!open) setPreviewEvent(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Bukti Pembayaran — {previewEvent?.title}</DialogTitle>
            <DialogDescription>
              Tagihan: {previewEvent ? formatRupiah(previewEvent.totalPrice) : ""}
              {previewEvent?.paymentSenderName
                ? ` · Pengirim: ${previewEvent.paymentSenderName}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {previewEvent ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={`/api/events/${previewEvent.id}/payment/proof?t=${encodeURIComponent(previewEvent.paymentUploadedAt ?? "1")}`}
              alt={`Bukti pembayaran ${previewEvent.title}`}
              className="max-h-[65vh] w-full rounded-lg border bg-muted/20 object-contain"
            />
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setPreviewEvent(null)}
            >
              Tutup
            </Button>
            {previewEvent && previewEvent.paymentStatus !== "APPROVED" ? (
              <Button
                type="button"
                className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() => handleApprove(previewEvent)}
                disabled={isPending}
              >
                <CheckCircle2 className="size-4" />
                Approve &amp; Aktifkan
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Reason Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Bukti Pembayaran?</DialogTitle>
            <DialogDescription>
              Berikan alasan singkat agar panitia event{" "}
              <strong>{rejectTarget?.title}</strong> dapat mengupload ulang.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">Alasan Penolakan</Label>
              <Textarea
                id="reject-reason"
                rows={3}
                maxLength={300}
                placeholder="Contoh: Nominal kurang atau gambar buram tidak terbaca."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                disabled={isPending}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRejectTarget(null)}
                disabled={isPending}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isPending}
              >
                Tolak Pembayaran
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
