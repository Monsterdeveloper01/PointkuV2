"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Landmark,
  Upload,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/core/cart";
import {
  PAYMENT_BANK_INFO,
  getPaymentStatusLabel,
} from "@/core/payments/config";

export function PaymentUploadPanel({
  eventId,
  eventTitle,
  eventStatus,
  totalPrice,
  paymentStatus,
  paymentSenderName,
  paymentUploadedAt,
  paymentRejectReason,
  hasProof,
}: {
  eventId: string;
  eventTitle: string;
  eventStatus: string;
  totalPrice: number;
  paymentStatus: string;
  paymentSenderName: string | null;
  paymentUploadedAt: string | null;
  paymentRejectReason: string | null;
  hasProof: boolean;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [senderName, setSenderName] = useState(paymentSenderName ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  const isApproved = paymentStatus === "APPROVED" || eventStatus === "ACTIVE";
  const isPending = paymentStatus === "PENDING" && !isApproved;
  const isRejected = paymentStatus === "REJECTED" && !isApproved;

  async function copyAccount() {
    try {
      await navigator.clipboard.writeText(PAYMENT_BANK_INFO.accountNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    setFile(picked);
    setMessage(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(picked ? URL.createObjectURL(picked) : null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setMessage({
        type: "error",
        text: "Pilih foto/screenshot bukti transfer terlebih dahulu.",
      });
      return;
    }

    setUploading(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("proof", file);
      formData.append("senderName", senderName);

      const res = await fetch(`/api/events/${eventId}/payment`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setMessage({
          type: "error",
          text: data.error || "Gagal mengupload bukti pembayaran.",
        });
        return;
      }

      setFile(null);
      setPreviewUrl(null);
      setMessage({
        type: "success",
        text: "Bukti pembayaran berhasil dikirim! Event akan aktif otomatis setelah disetujui admin.",
      });
      router.refresh();
    } catch {
      setMessage({
        type: "error",
        text: "Terjadi gangguan jaringan saat mengupload bukti pembayaran.",
      });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <Card
        className={
          isApproved
            ? "border-emerald-300 bg-emerald-50/70"
            : isRejected
              ? "border-destructive/40 bg-red-50/70"
              : isPending
                ? "border-amber-300 bg-amber-50/70"
                : "border-[#2B468B]/30 bg-[#EEF2FA]/60"
        }
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
          <div className="flex items-start gap-3">
            {isApproved ? (
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-700" />
            ) : isRejected ? (
              <XCircle className="mt-0.5 size-6 shrink-0 text-destructive" />
            ) : (
              <Clock className="mt-0.5 size-6 shrink-0 text-amber-700" />
            )}
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-bold text-[#2B2F36]">
                  {eventTitle}
                </p>
                <Badge
                  variant={
                    isApproved
                      ? "default"
                      : isRejected
                        ? "destructive"
                        : "secondary"
                  }
                  className={
                    isApproved ? "bg-emerald-600 text-white" : undefined
                  }
                >
                  {isApproved
                    ? "Disetujui & Event Aktif"
                    : getPaymentStatusLabel(paymentStatus)}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {isApproved
                  ? "Pembayaran telah terverifikasi. Event aktif dan siap digunakan oleh panitia & juri."
                  : isRejected
                    ? `Pembayaran ditolak admin${paymentRejectReason ? `: "${paymentRejectReason}"` : ""}. Silakan upload ulang bukti transfer yang valid.`
                    : isPending
                      ? "Bukti pembayaran sudah masuk dan sedang menunggu persetujuan admin. Event belum aktif hingga disetujui."
                      : "Transfer sesuai total tagihan di bawah, lalu upload bukti transfer agar admin dapat mengaktifkan event Anda."}
              </p>
            </div>
          </div>

          <div className="rounded-xl border bg-white px-4 py-2 text-right">
            <p className="text-[11px] font-medium text-muted-foreground">
              Total Tagihan
            </p>
            <p className="text-xl font-extrabold tabular-nums text-[#2B468B]">
              {formatRupiah(totalPrice)}
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bank Account Card */}
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4 text-[#2B468B]" />
              Rekening Tujuan Transfer
            </CardTitle>
            <CardDescription>
              Lakukan transfer tepat sesuai nominal tagihan event Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 rounded-xl border bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Bank</span>
                <span className="font-bold text-[#2B2F36]">
                  {PAYMENT_BANK_INFO.bankName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">No. Rekening</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-extrabold tracking-wide text-[#2B468B]">
                    {PAYMENT_BANK_INFO.accountNumber}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={copyAccount}
                  >
                    {copied ? (
                      <>
                        <Check className="size-3.5 text-emerald-600" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        Salin
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Atas Nama</span>
                <span className="font-bold text-[#2B2F36]">
                  {PAYMENT_BANK_INFO.accountHolder}
                </span>
              </div>
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="text-muted-foreground">Nominal Transfer</span>
                <span className="text-base font-extrabold tabular-nums text-[#D6000D]">
                  {formatRupiah(totalPrice)}
                </span>
              </div>
            </div>

            {hasProof ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">
                  Bukti Transfer Terakhir
                  {paymentUploadedAt
                    ? ` (diupload ${new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(paymentUploadedAt))})`
                    : ""}
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/events/${eventId}/payment/proof?t=${encodeURIComponent(paymentUploadedAt ?? "1")}`}
                  alt={`Bukti pembayaran event ${eventTitle}`}
                  className="max-h-72 w-full rounded-xl border bg-muted/20 object-contain"
                />
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Upload Form Card */}
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Upload className="size-4 text-[#2B468B]" />
              {hasProof ? "Ganti Bukti Pembayaran" : "Upload Bukti Pembayaran"}
            </CardTitle>
            <CardDescription>
              Format gambar: PNG, JPG/JPEG, atau WEBP (maksimal 5 MB).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isApproved ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 text-center text-sm text-emerald-800">
                Pembayaran sudah disetujui oleh admin. Anda tidak perlu
                mengupload ulang bukti transfer.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sender-name">
                    Nama Pemilik Rekening Pengirim (opsional)
                  </Label>
                  <Input
                    id="sender-name"
                    placeholder="Contoh: Budi Santoso (BCA)"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    disabled={uploading}
                    maxLength={100}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proof-file">File Bukti Transfer</Label>
                  <Input
                    id="proof-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    disabled={uploading}
                    required
                  />
                </div>

                {previewUrl ? (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">
                      Pratinjau gambar yang akan dikirim:
                    </p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Pratinjau bukti pembayaran"
                      className="max-h-56 w-full rounded-xl border bg-muted/20 object-contain"
                    />
                  </div>
                ) : null}

                {message ? (
                  <p
                    role={message.type === "error" ? "alert" : "status"}
                    className={
                      message.type === "error"
                        ? "rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                        : "rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700"
                    }
                  >
                    {message.text}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  className="w-full gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  disabled={uploading || !file}
                >
                  <Upload className="size-4" />
                  {uploading
                    ? "Mengupload..."
                    : hasProof
                      ? "Kirim Ulang Bukti Pembayaran"
                      : "Kirim Bukti Pembayaran"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
