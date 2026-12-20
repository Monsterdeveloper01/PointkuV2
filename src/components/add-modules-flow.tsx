"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  ReceiptText,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ModuleDetailModal } from "@/components/modules/module-detail-modal";
import { ModuleIcon, type CatalogModule } from "@/components/modules/module-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { calculateCartTotal, formatRupiah } from "@/core/cart";
import { cn } from "@/lib/utils";

export interface AddonOrderSummary {
  id: string;
  moduleIds: string[];
  moduleNames: string[];
  totalPrice: number;
  paymentStatus: string;
  senderName: string | null;
  rejectReason: string | null;
  uploadedAt: string;
}

export function AddModulesFlow({
  eventId,
  eventTitle,
  modules,
  activeModuleIds,
  bankInfo,
  addonOrders = [],
}: {
  eventId: string;
  eventTitle: string;
  modules: CatalogModule[];
  activeModuleIds: string[];
  bankInfo: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  };
  addonOrders?: AddonOrderSummary[];
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeSet = new Set(activeModuleIds);
  const pendingModuleSet = new Set(
    addonOrders
      .filter((o) => o.paymentStatus === "PENDING")
      .flatMap((o) => o.moduleIds)
  );
  const availableModules = modules.filter(
    (m) => !m.comingSoon && !activeSet.has(m.id) && !pendingModuleSet.has(m.id)
  );

  const [step, setStep] = useState<"select" | "checkout">("select");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeModalMod, setActiveModalMod] = useState<CatalogModule | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);

  const [senderName, setSenderName] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const selectedModules = availableModules.filter((m) =>
    selectedIds.includes(m.id)
  );
  const additionalTotal = calculateCartTotal(selectedModules);

  function toggleSelect(id: string) {
    if (activeSet.has(id) || pendingModuleSet.has(id)) return;
    const mod = modules.find((m) => m.id === id);
    if (!mod || mod.comingSoon) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function openDetail(mod: CatalogModule) {
    setActiveModalMod(mod);
    setModalOpen(true);
  }

  async function handleCopyAccount() {
    try {
      await navigator.clipboard.writeText(bankInfo.accountNumber);
      setCopiedAcc(true);
      setTimeout(() => setCopiedAcc(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleSubmitProof(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (selectedIds.length === 0) {
      setError("Pilih minimal 1 modul tambahan.");
      return;
    }
    if (senderName.trim().length < 2) {
      setError("Nama pengirim / pemilik rekening wajib diisi.");
      return;
    }
    if (!proofFile) {
      setError("Pilih file gambar bukti transfer terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("moduleIds", JSON.stringify(selectedIds));
      formData.append("senderName", senderName.trim());
      formData.append("proof", proofFile);

      const res = await fetch(`/api/events/${eventId}/modules/addon-order`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Gagal mengirim bukti pembayaran.");
        return;
      }

      setSubmittedMessage(
        "Bukti pembayaran add-on berhasil dikirim! Modul akan otomatis aktif setelah diverifikasi admin pusat."
      );
      setSelectedIds([]);
      setSenderName("");
      setProofFile(null);
      setStep("select");
      router.refresh();
    } catch {
      setError("Terjadi gangguan jaringan saat mengunggah bukti.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (step === "checkout") {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 gap-1.5"
          onClick={() => setStep("select")}
          disabled={isSubmitting}
        >
          <ArrowLeft className="size-4" />
          Ubah Pilihan Modul
        </Button>

        <form onSubmit={handleSubmitProof}>
          <Card className="bg-white shadow-sm">
            <CardHeader>
              <CardTitle>Pembayaran Add-on &amp; Verifikasi Admin</CardTitle>
              <CardDescription>
                Event: <strong className="text-[#2B2F36]">{eventTitle}</strong>.
                Modul baru akan aktif setelah bukti transfer disetujui admin
                pusat.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Selected Modules */}
              <div className="space-y-2">
                {selectedModules.map((mod) => (
                  <div
                    key={mod.id}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-[#F8FAFC] p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: mod.color || "#2B468B" }}
                      >
                        <ModuleIcon name={mod.icon} className="size-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#2B2F36]">
                          {mod.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Add-on modul baru
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-[#2B2F36]">
                      {formatRupiah(mod.price)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Total + Bank Jago Transfer Box */}
              <div className="space-y-3 rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA]/50 p-4">
                <div className="flex items-center justify-between border-b border-[#2B468B]/15 pb-3">
                  <span className="text-sm font-medium text-[#2B2F36]">
                    Total Transfer Add-on
                  </span>
                  <span className="text-xl font-extrabold tabular-nums text-[#2B468B]">
                    {formatRupiah(additionalTotal)}
                  </span>
                </div>

                <div className="space-y-1 text-sm">
                  <p className="text-xs font-medium text-muted-foreground">
                    Transfer ke Rekening Resmi PointKu:
                  </p>
                  <p className="font-bold text-[#2B2F36]">
                    {bankInfo.bankName} — a.n. {bankInfo.accountHolder}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2">
                    <span className="font-mono text-base font-bold tracking-wider text-[#2B468B]">
                      {bankInfo.accountNumber}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={handleCopyAccount}
                    >
                      {copiedAcc ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      {copiedAcc ? "Tersalin" : "Salin"}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Sender Name + Proof Upload */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="addon-sender-name">
                    Nama Pengirim / Pemilik Rekening
                  </Label>
                  <Input
                    id="addon-sender-name"
                    placeholder="Contoh: Budi Santoso"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="addon-proof-file">
                    Upload Bukti Transfer (PNG / JPG / WEBP, maks. 5 MB)
                  </Label>
                  <Input
                    id="addon-proof-file"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                    disabled={isSubmitting}
                    required
                  />
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                <span>
                  Selama menunggu verifikasi admin pusat, event, data nilai,
                  modul yang sudah aktif, dan <strong>Kode PIN Juri</strong>{" "}
                  tetap berjalan normal.
                </span>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              ) : null}
            </CardContent>

            <CardFooter className="flex justify-end border-t pt-4">
              <Button
                type="submit"
                disabled={isSubmitting || selectedIds.length === 0}
                className="w-full gap-2 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <Upload className="size-4" />
                {isSubmitting
                  ? "Mengunggah Bukti..."
                  : "Kirim Bukti & Menunggu Verifikasi Admin"}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-28">
      {submittedMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>{submittedMessage}</span>
        </div>
      ) : null}

      {/* Existing Add-on Order Status List */}
      {addonOrders.length > 0 ? (
        <Card className="bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-[#2B2F36]">
              Riwayat Pengajuan Add-on
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {addonOrders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-2 rounded-lg border bg-[#F8FAFC] px-3.5 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate text-sm font-semibold text-[#2B2F36]">
                    {order.moduleNames.join(", ")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatRupiah(order.totalPrice)}
                    {order.senderName ? ` · Pengirim: ${order.senderName}` : ""}
                  </p>
                  {order.paymentStatus === "REJECTED" && order.rejectReason ? (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <AlertCircle className="size-3.5 shrink-0" />
                      Alasan ditolak: {order.rejectReason}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {order.paymentStatus === "APPROVED" ? (
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 bg-white px-2 text-xs"
                    >
                      <Link
                        href={`/events/${eventId}/receipt?addonOrderId=${encodeURIComponent(order.id)}`}
                      >
                        <ReceiptText className="size-3.5 text-[#2B468B]" />
                        Kuitansi
                      </Link>
                    </Button>
                  ) : null}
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
                          ? "shrink-0 gap-1 bg-amber-100 text-amber-800 hover:bg-amber-100"
                          : "shrink-0"
                    }
                  >
                    {order.paymentStatus === "PENDING" ? (
                      <>
                        <Clock className="size-3" />
                        Menunggu Verifikasi
                      </>
                    ) : order.paymentStatus === "APPROVED" ? (
                      "Disetujui & Aktif"
                    ) : (
                      "Ditolak"
                    )}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((mod) => {
          const isAlreadyActive = activeSet.has(mod.id);
          const isPendingApproval = pendingModuleSet.has(mod.id);
          const isSelected = selectedIds.includes(mod.id);
          const isDisabled =
            isAlreadyActive || isPendingApproval || mod.comingSoon;
          const accentColor = mod.color || "#2B468B";

          return (
            <div
              key={mod.id}
              role={isDisabled ? undefined : "button"}
              tabIndex={isDisabled ? undefined : 0}
              aria-pressed={isDisabled ? undefined : isSelected}
              onClick={() => {
                if (isDisabled) openDetail(mod);
                else toggleSelect(mod.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isDisabled) openDetail(mod);
                  else toggleSelect(mod.id);
                }
              }}
              className={cn(
                "group relative flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 transition-[border-color,box-shadow,transform] duration-200 active:scale-[0.99]",
                isAlreadyActive
                  ? "border-emerald-500/35 bg-emerald-50/30"
                  : isPendingApproval
                    ? "border-amber-400/50 bg-amber-50/30"
                    : mod.comingSoon
                      ? "border-border/80 opacity-80"
                      : isSelected
                        ? "border-[#2B468B] bg-[#EEF2FA]/45 shadow-md ring-2 ring-[#2B468B]/20"
                        : "border-border hover:border-[#2B468B]/40 hover:shadow-md"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex size-12 items-center justify-center rounded-xl text-white shadow-sm"
                    style={{ backgroundColor: accentColor }}
                  >
                    <ModuleIcon name={mod.icon} className="size-6" />
                  </div>

                  {isAlreadyActive ? (
                    <Badge className="gap-1 bg-emerald-600 text-[11px] text-white">
                      <CheckCircle2 className="size-3" />
                      Sudah Aktif
                    </Badge>
                  ) : isPendingApproval ? (
                    <Badge className="gap-1 bg-amber-500 text-[11px] text-white hover:bg-amber-500">
                      <Clock className="size-3" />
                      Menunggu Verifikasi
                    </Badge>
                  ) : mod.comingSoon ? (
                    <Badge variant="secondary" className="text-[11px]">
                      Segera Hadir
                    </Badge>
                  ) : (
                    <div
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full border transition-colors duration-150",
                        isSelected
                          ? "border-[#2B468B] bg-[#2B468B] text-white"
                          : "border-input bg-white text-transparent"
                      )}
                      aria-hidden="true"
                    >
                      <Check className="size-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-1.5">
                  <h2 className="text-base font-bold tracking-tight text-[#2B2F36]">
                    {mod.name}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {mod.summary ?? mod.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t pt-3.5">
                <span className="text-sm font-semibold tabular-nums text-[#2B2F36]">
                  {formatRupiah(mod.price)}
                  <span className="text-xs font-normal text-muted-foreground">
                    /event
                  </span>
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDetail(mod);
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#2B468B] transition-colors hover:bg-[#EEF2FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Info className="size-3.5" />
                  Selengkapnya
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ModuleDetailModal
        moduleItem={activeModalMod}
        open={modalOpen}
        onOpenChange={setModalOpen}
        isSelected={
          activeModalMod ? selectedIds.includes(activeModalMod.id) : false
        }
        onToggleSelect={
          activeModalMod &&
          !activeSet.has(activeModalMod.id) &&
          !pendingModuleSet.has(activeModalMod.id)
            ? toggleSelect
            : undefined
        }
      />

      {/* Sticky Bottom Summary Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 py-3.5 shadow-[0_-4px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="font-semibold text-[#2B2F36]">
              {selectedIds.length} modul baru dipilih
            </span>
            <span className="text-muted-foreground">
              Tambahan biaya:{" "}
              <strong className="text-base font-bold tabular-nums text-[#2B468B]">
                {formatRupiah(additionalTotal)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${eventId}`}>Batal</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selectedIds.length === 0}
              onClick={() => setStep("checkout")}
              className="gap-1.5 bg-[#2B468B] px-5 text-white hover:bg-[#233A73]"
            >
              Lanjut Pembayaran Add-on
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
