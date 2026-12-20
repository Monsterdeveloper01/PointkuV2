"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Ticket,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export interface PublicTicketTier {
  id: string;
  name: string;
  price: number;
  quota: number;
  soldCount: number;
}

export interface PublicParticipantOption {
  id: string;
  code: string;
  name: string;
  categoryName: string;
}

interface PublicTicketBuyFormProps {
  eventId: string;
  eventTitle: string;
  eventDateLabel: string;
  ticketPaymentInfo: string | null;
  ticketQrisUrl: string | null;
  enableSupporterSchoolVote: boolean;
  tiers: PublicTicketTier[];
  participants: PublicParticipantOption[];
}

function formatRupiah(amount: number): string {
  if (amount <= 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function PublicTicketBuyForm({
  eventId,
  eventTitle,
  eventDateLabel,
  ticketPaymentInfo,
  ticketQrisUrl,
  enableSupporterSchoolVote,
  tiers,
  participants,
}: PublicTicketBuyFormProps) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [supportedParticipantId, setSupportedParticipantId] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [qrisZoomOpen, setQrisZoomOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedItems = useMemo(() => {
    return tiers
      .map((tier) => ({
        tier,
        qty: Math.max(0, quantities[tier.id] ?? 0),
        remaining: Math.max(0, tier.quota - tier.soldCount),
      }))
      .filter((row) => row.qty > 0);
  }, [tiers, quantities]);

  const totalQty = useMemo(
    () => selectedItems.reduce((sum, row) => sum + row.qty, 0),
    [selectedItems]
  );

  const totalAmount = useMemo(
    () => selectedItems.reduce((sum, row) => sum + row.qty * row.tier.price, 0),
    [selectedItems]
  );

  const needsPaymentProof = totalAmount > 0;

  function adjustQty(tier: PublicTicketTier, delta: number) {
    setErrorMessage(null);
    const remaining = Math.max(0, tier.quota - tier.soldCount);
    setQuantities((prev) => {
      const current = prev[tier.id] ?? 0;
      const next = Math.min(remaining, Math.max(0, current + delta));
      return { ...prev, [tier.id]: next };
    });
  }

  function handleProofChange(event: React.ChangeEvent<HTMLInputElement>) {
    setErrorMessage(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Bukti pembayaran harus berupa file gambar (JPG, PNG, WEBP).");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage("Ukuran file bukti pembayaran maksimal 5 MB.");
      event.target.value = "";
      return;
    }

    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  }

  function clearProofFile() {
    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    setProofFile(null);
    setProofPreviewUrl(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (selectedItems.length === 0 || totalQty === 0) {
      setErrorMessage("Pilih minimal 1 tiket terlebih dahulu.");
      return;
    }

    for (const item of selectedItems) {
      if (item.qty > item.remaining) {
        setErrorMessage(
          `Kuota tiket "${item.tier.name}" tidak mencukupi (tersisa ${item.remaining}).`
        );
        return;
      }
    }

    if (!buyerName.trim()) {
      setErrorMessage("Nama lengkap pembeli wajib diisi.");
      return;
    }

    if (!buyerPhone.trim()) {
      setErrorMessage("Nomor WhatsApp pembeli wajib diisi.");
      return;
    }

    if (needsPaymentProof && !proofFile) {
      setErrorMessage("Silakan unggah bukti pembayaran terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("eventId", eventId);
      formData.append("buyerName", buyerName.trim());
      formData.append("buyerPhone", buyerPhone.trim());
      if (buyerEmail.trim()) {
        formData.append("buyerEmail", buyerEmail.trim());
      }
      if (enableSupporterSchoolVote && supportedParticipantId) {
        formData.append("supportedParticipantId", supportedParticipantId);
      }
      formData.append(
        "items",
        JSON.stringify(
          selectedItems.map((row) => ({
            tierId: row.tier.id,
            qty: row.qty,
          }))
        )
      );
      if (proofFile) {
        formData.append("file", proofFile);
      }

      const response = await fetch("/api/tickets/order", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        orderToken?: string;
        redirectUrl?: string;
        error?: string;
        message?: string;
      };

      if (!response.ok || !data.ok || !data.orderToken) {
        setErrorMessage(
          data.error ||
            data.message ||
            "Gagal membuat pesanan tiket. Silakan periksa kembali data Anda."
        );
        setSubmitting(false);
        return;
      }

      router.push(data.redirectUrl || `/tiket/${data.orderToken}`);
    } catch {
      setErrorMessage(
        "Terjadi gangguan jaringan saat mengirim pesanan. Silakan coba lagi."
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-12">
      {/* Step 1: Select Tickets */}
      <Card className="border-border/80 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#2B468B]/10 text-[#2B468B]">
              <Ticket className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base text-[#2B2F36]">
                1. Pilih Kategori Tiket
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {eventTitle} • {eventDateLabel}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {tiers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-[#F8FAFC] p-6 text-center text-sm text-muted-foreground">
              Belum ada kategori tiket yang tersedia saat ini.
            </div>
          ) : (
            tiers.map((tier) => {
              const remaining = Math.max(0, tier.quota - tier.soldCount);
              const soldOut = remaining <= 0;
              const qty = quantities[tier.id] ?? 0;

              return (
                <div
                  key={tier.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                    qty > 0
                      ? "border-[#2B468B]/50 bg-[#2B468B]/[0.03]"
                      : "border-border/80 bg-white"
                  } ${soldOut ? "opacity-65" : ""}`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#2B2F36]">{tier.name}</p>
                      {soldOut ? (
                        <Badge className="bg-[#D6000D]/10 text-[#D6000D] hover:bg-[#D6000D]/10">
                          Habis
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-200 bg-emerald-50 text-emerald-700"
                        >
                          Sisa {remaining}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#2B468B]">
                      {formatRupiah(tier.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-lg border-border"
                      onClick={() => adjustQty(tier, -1)}
                      disabled={qty <= 0 || submitting}
                      aria-label={`Kurangi jumlah ${tier.name}`}
                    >
                      <Minus className="size-4" />
                    </Button>
                    <span className="w-7 text-center text-sm font-bold tabular-nums text-[#2B2F36]">
                      {qty}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 rounded-lg border-[#2B468B]/40 text-[#2B468B] hover:bg-[#2B468B] hover:text-white"
                      onClick={() => adjustQty(tier, 1)}
                      disabled={soldOut || qty >= remaining || submitting}
                      aria-label={`Tambah jumlah ${tier.name}`}
                    >
                      <Plus className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Step 2: Buyer Info */}
      <Card className="border-border/80 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#2B468B]/10 text-[#2B468B]">
              <Users className="size-4" />
            </div>
            <CardTitle className="text-base text-[#2B2F36]">
              2. Data Pembeli
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="buyerName">
              Nama Lengkap <span className="text-[#D6000D]">*</span>
            </Label>
            <Input
              id="buyerName"
              value={buyerName}
              onChange={(e) => setBuyerName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              required
              disabled={submitting}
              autoComplete="name"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="buyerPhone">
                Nomor WhatsApp <span className="text-[#D6000D]">*</span>
              </Label>
              <Input
                id="buyerPhone"
                type="tel"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                required
                disabled={submitting}
                autoComplete="tel"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="buyerEmail">Email (Opsional)</Label>
              <Input
                id="buyerEmail"
                type="email"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="budi@email.com"
                disabled={submitting}
                autoComplete="email"
              />
            </div>
          </div>

          {enableSupporterSchoolVote && participants.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-[#2B468B]/20 bg-[#2B468B]/[0.03] p-3.5">
              <Label htmlFor="supportedParticipantId" className="text-[#2B468B]">
                Sekolah / Tim yang Didukung (Opsional)
              </Label>
              <select
                id="supportedParticipantId"
                value={supportedParticipantId}
                onChange={(e) => setSupportedParticipantId(e.target.value)}
                disabled={submitting}
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-[#2B2F36] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B468B]"
              >
                <option value="">— Pilih sekolah / tim favorit Anda —</option>
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name} ({p.categoryName})
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Setiap tiket yang disetujui akan menambah dukungan suporter untuk
                tim pilihan Anda.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 3: Payment Info & Proof Upload */}
      <Card className="border-border/80 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[#2B468B]/10 text-[#2B468B]">
              <QrCode className="size-4" />
            </div>
            <CardTitle className="text-base text-[#2B2F36]">
              3. Ringkasan & Pembayaran
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Live summary */}
          <div className="rounded-xl border border-border/80 bg-[#F8FAFC] p-4">
            {selectedItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada tiket yang dipilih.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedItems.map(({ tier, qty }) => (
                  <div
                    key={tier.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-[#2B2F36]">
                      {tier.name}{" "}
                      <span className="text-muted-foreground">× {qty}</span>
                    </span>
                    <span className="font-medium tabular-nums text-[#2B2F36]">
                      {formatRupiah(tier.price * qty)}
                    </span>
                  </div>
                ))}
                <div className="my-2 border-t border-border/80" />
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#2B2F36]">
                    Total ({totalQty} tiket)
                  </span>
                  <span className="text-xl font-extrabold tabular-nums text-[#2B468B]">
                    {formatRupiah(totalAmount)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {needsPaymentProof && (ticketPaymentInfo || ticketQrisUrl) && (
            <div className="space-y-3 rounded-xl border border-[#2B468B]/20 bg-white p-4">
              {ticketPaymentInfo && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#2B468B]">
                    Instruksi Pembayaran Panitia
                  </p>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#2B2F36]">
                    {ticketPaymentInfo}
                  </p>
                </div>
              )}

              {ticketQrisUrl && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#2B468B]">
                    Scan QRIS Resmi
                  </p>
                  <button
                    type="button"
                    onClick={() => setQrisZoomOpen(true)}
                    className="group relative mx-auto block overflow-hidden rounded-xl border border-border bg-white p-2 shadow-xs transition hover:border-[#2B468B]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ticketQrisUrl}
                      alt="QRIS Pembayaran Panitia"
                      className="max-h-64 w-auto rounded-lg object-contain"
                    />
                    <span className="mt-1.5 block text-center text-[11px] font-medium text-[#2B468B] group-hover:underline">
                      Ketuk gambar untuk memperbesar
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {needsPaymentProof && (
            <div className="space-y-2">
              <Label htmlFor="paymentProof">
                Unggah Bukti Pembayaran{" "}
                <span className="text-[#D6000D]">*</span>
              </Label>

              {!proofPreviewUrl ? (
                <label
                  htmlFor="paymentProof"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#2B468B]/30 bg-[#F8FAFC] px-4 py-6 text-center transition hover:border-[#2B468B] hover:bg-[#2B468B]/[0.03]"
                >
                  <ImagePlus className="size-7 text-[#2B468B]" />
                  <div>
                    <p className="text-sm font-semibold text-[#2B2F36]">
                      Pilih foto / tangkapan layar bukti transfer
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Format JPG, PNG, atau WEBP (maks. 5 MB)
                    </p>
                  </div>
                  <input
                    id="paymentProof"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={handleProofChange}
                    disabled={submitting}
                  />
                </label>
              ) : (
                <div className="relative overflow-hidden rounded-xl border border-border bg-[#F8FAFC] p-3">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={proofPreviewUrl}
                      alt="Pratinjau bukti pembayaran"
                      className="size-20 rounded-lg border border-border bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-sm font-medium text-[#2B2F36]">
                        {proofFile?.name}
                      </p>
                      <p className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="size-3.5" />
                        Siap diunggah
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={clearProofFile}
                      disabled={submitting}
                      className="text-[#D6000D] hover:bg-red-50 hover:text-[#D6000D]"
                      aria-label="Hapus bukti pembayaran"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-[#D6000D]"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting || tiers.length === 0 || totalQty === 0}
            className="h-12 w-full rounded-xl bg-[#2B468B] text-base font-bold text-white shadow-sm hover:bg-[#223973]"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 size-5 animate-spin" />
                Memproses Pesanan...
              </>
            ) : (
              <>
                <Ticket className="mr-2 size-5" />
                Pesan Tiket Sekarang
              </>
            )}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Setelah pesanan dikirim, Anda akan diarahkan ke halaman status tiket
            untuk menunggu verifikasi panitia.
          </p>
        </CardContent>
      </Card>

      {/* QRIS zoom modal */}
      {qrisZoomOpen && ticketQrisUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau QRIS Pembayaran"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setQrisZoomOpen(false)}
        >
          <div
            className="relative max-w-sm rounded-2xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2 size-8 rounded-full"
              onClick={() => setQrisZoomOpen(false)}
              aria-label="Tutup pratinjau QRIS"
            >
              <X className="size-4" />
            </Button>
            <p className="mb-3 pr-8 text-sm font-bold text-[#2B2F36]">
              QRIS Pembayaran — {eventTitle}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ticketQrisUrl}
              alt="QRIS Pembayaran Panitia"
              className="w-full rounded-xl border border-border object-contain"
            />
          </div>
        </div>
      )}
    </form>
  );
}
