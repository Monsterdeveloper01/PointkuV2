"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, PackagePlus, XCircle } from "lucide-react";
import {
  approveAddonOrderAction,
  rejectAddonOrderAction,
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
import { getPaymentStatusLabel } from "@/core/payments/config";

export interface AdminAddonOrderItem {
  id: string;
  eventId: string;
  eventTitle: string;
  ownerName: string;
  ownerEmail: string;
  moduleNames: string[];
  totalPrice: number;
  paymentStatus: string;
  senderName: string | null;
  hasProof: boolean;
  uploadedAt: string;
  rejectReason: string | null;
}

export function AdminAddonOrdersPanel({
  orders,
}: {
  orders: AdminAddonOrderItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [previewOrder, setPreviewOrder] =
    useState<AdminAddonOrderItem | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<AdminAddonOrderItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const pendingCount = orders.filter((o) => o.paymentStatus === "PENDING").length;

  function handleApprove(order: AdminAddonOrderItem) {
    setMessage(null);
    startTransition(async () => {
      const res = await approveAddonOrderAction(order.id);
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Add-on "${order.moduleNames.join(", ")}" untuk ${order.eventTitle} disetujui & langsung aktif.`,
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
      const res = await rejectAddonOrderAction(target.id, rejectReason);
      setRejectTarget(null);
      setRejectReason("");
      if (!res.ok) {
        setMessage({ type: "error", text: res.error });
        return;
      }
      setMessage({
        type: "success",
        text: `Pengajuan add-on untuk ${target.eventTitle} ditolak.`,
      });
      router.refresh();
    });
  }

  return (
    <Card className="bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <PackagePlus className="size-5 text-[#2B468B]" />
              Verifikasi Pembayaran Tambah Modul (Add-on)
            </CardTitle>
            <CardDescription>
              Modul tambahan hanya akan aktif di event panitia setelah disetujui
              di sini.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className={
              pendingCount > 0
                ? "border-amber-400 bg-amber-50 text-amber-800"
                : ""
            }
          >
            {pendingCount} menunggu verifikasi
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {message ? (
          <p
            role={message.type === "error" ? "alert" : "status"}
            className={
              message.type === "error"
                ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                : "rounded-md border border-emerald-500/40 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
            }
          >
            {message.text}
          </p>
        ) : null}

        {orders.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            Belum ada pengajuan tambah modul (add-on).
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#2B2F36]">
                        {order.eventTitle}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {order.ownerName} ({order.ownerEmail})
                      </p>
                    </div>
                    <Badge
                      variant={
                        order.paymentStatus === "APPROVED"
                          ? "default"
                          : order.paymentStatus === "REJECTED"
                            ? "destructive"
                            : "secondary"
                      }
                      className={
                        order.paymentStatus === "APPROVED"
                          ? "shrink-0 bg-emerald-600 text-white"
                          : order.paymentStatus === "PENDING"
                            ? "shrink-0 bg-amber-100 text-amber-800 hover:bg-amber-100"
                            : "shrink-0"
                      }
                    >
                      {getPaymentStatusLabel(order.paymentStatus)}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs">
                    <span className="font-medium text-[#2B2F36]">
                      {order.moduleNames.join(", ")}
                    </span>
                    <span className="font-bold tabular-nums text-[#2B468B]">
                      {formatRupiah(order.totalPrice)}
                    </span>
                  </div>

                  <div className="space-y-0.5 text-xs text-muted-foreground">
                    {order.senderName ? (
                      <p>
                        <strong className="text-foreground">Pengirim:</strong>{" "}
                        {order.senderName}
                      </p>
                    ) : null}
                    <p>
                      <strong className="text-foreground">Upload:</strong>{" "}
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(order.uploadedAt))}
                    </p>
                    {order.rejectReason ? (
                      <p className="text-destructive">
                        <strong>Alasan ditolak:</strong> {order.rejectReason}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {order.hasProof ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 bg-white"
                      onClick={() => setPreviewOrder(order)}
                    >
                      <Eye className="size-3.5" />
                      Lihat Bukti
                    </Button>
                  ) : null}

                  {order.paymentStatus !== "APPROVED" ? (
                    <Button
                      type="button"
                      size="sm"
                      className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                      disabled={isPending}
                      onClick={() => handleApprove(order)}
                    >
                      <CheckCircle2 className="size-3.5" />
                      Approve &amp; Aktifkan Modul
                    </Button>
                  ) : null}

                  {order.paymentStatus === "PENDING" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={isPending}
                      onClick={() => {
                        setRejectTarget(order);
                        setRejectReason("");
                      }}
                    >
                      <XCircle className="size-3.5" />
                      Tolak
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Proof Preview Modal */}
      <Dialog
        open={Boolean(previewOrder)}
        onOpenChange={(open) => {
          if (!open) setPreviewOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Bukti Transfer Add-on</DialogTitle>
            <DialogDescription>
              {previewOrder?.eventTitle} —{" "}
              {previewOrder?.moduleNames.join(", ")}
            </DialogDescription>
          </DialogHeader>
          {previewOrder ? (
            <div className="overflow-hidden rounded-lg border bg-[#F8FAFC]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/events/${previewOrder.eventId}/modules/addon-order/${previewOrder.id}/proof`}
                alt={`Bukti transfer add-on ${previewOrder.eventTitle}`}
                className="max-h-[65vh] w-full object-contain"
              />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Reject Reason Modal */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tolak Pembayaran Add-on?</DialogTitle>
            <DialogDescription>
              Berikan alasan singkat agar panitia event{" "}
              <strong>{rejectTarget?.eventTitle}</strong> dapat mengupload
              ulang.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="addon-reject-reason">Alasan Penolakan</Label>
              <Textarea
                id="addon-reject-reason"
                rows={3}
                maxLength={300}
                placeholder="Contoh: Nominal kurang atau bukti tidak terbaca."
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
              <Button type="submit" variant="destructive" disabled={isPending}>
                Tolak Pengajuan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
