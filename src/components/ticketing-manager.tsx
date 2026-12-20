"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Save,
  Search,
  Settings2,
  ShoppingBag,
  Trash2,
  Trophy,
  Upload,
  XCircle,
} from "lucide-react";
import {
  approveTicketOrderAction,
  createTicketTierAction,
  deleteTicketTierAction,
  rejectTicketOrderAction,
  saveTicketingSettingsAction,
  updateTicketTierAction,
  voidTicketItemAction,
} from "@/app/events/[id]/ticketing/actions";
import { TicketGateScanner } from "@/components/ticket-gate-scanner";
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
  buildWhatsappTicketMessage,
  ORDER_STATUS_LABELS,
  TICKET_ITEM_STATUS_LABELS,
  type TicketOrderItemSummary,
} from "@/modules/ticketing";

export interface TicketingTierRow {
  id: string;
  name: string;
  price: number;
  quota: number;
  soldCount: number;
  isActive: boolean;
}

export interface TicketingOrderItemRow {
  id: string;
  tierId: string;
  tierName: string;
  ticketCode: string;
  ticketToken: string;
  status: string;
  usedAt: string | null;
}

export interface TicketingOrderRow {
  id: string;
  orderToken: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string | null;
  totalAmount: number;
  itemsSummary: TicketOrderItemSummary[];
  paymentProofUrl: string | null;
  status: string;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  supportedParticipant: {
    id: string;
    code: string;
    name: string;
    categoryName: string;
  } | null;
  items: TicketingOrderItemRow[];
}

export interface SupporterLeaderboardRow {
  participantId: string;
  code: string;
  name: string;
  categoryName: string;
  ticketCount: number;
}

export interface TicketingManagerProps {
  eventId: string;
  eventTitle: string;
  initialSettings: {
    isTicketingEnabled: boolean;
    ticketPaymentInfo: string;
    ticketQrisUrl: string | null;
    enableSupporterSchoolVote: boolean;
  };
  initialTiers: TicketingTierRow[];
  initialOrders: TicketingOrderRow[];
  supporterLeaderboard: SupporterLeaderboardRow[];
}

type ActiveTab = "settings" | "orders" | "scanner";
type OrderFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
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

function normalizeWhatsappPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

function getOrderStatusBadgeClass(status: string): string {
  switch (status) {
    case "APPROVED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "REJECTED":
      return "border-[#FECACA] bg-[#FEF2F2] text-[#D6000D]";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

function getItemStatusBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "USED":
      return "border-slate-300 bg-slate-100 text-slate-700";
    case "VOID":
      return "border-[#FECACA] bg-[#FEF2F2] text-[#D6000D]";
    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}

export function TicketingManager({
  eventId,
  eventTitle,
  initialSettings,
  initialTiers,
  initialOrders,
  supporterLeaderboard,
}: TicketingManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<ActiveTab>("settings");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Settings state
  const [isTicketingEnabled, setIsTicketingEnabled] = useState(
    initialSettings.isTicketingEnabled
  );
  const [enableSupporterSchoolVote, setEnableSupporterSchoolVote] = useState(
    initialSettings.enableSupporterSchoolVote
  );
  const [ticketPaymentInfo, setTicketPaymentInfo] = useState(
    initialSettings.ticketPaymentInfo
  );
  const [ticketQrisUrl, setTicketQrisUrl] = useState<string | null>(
    initialSettings.ticketQrisUrl
  );
  const [uploadingQris, setUploadingQris] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Tier CRUD state
  const [tierDialogOpen, setTierDialogOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<TicketingTierRow | null>(null);
  const [tierName, setTierName] = useState("");
  const [tierPrice, setTierPrice] = useState("25000");
  const [tierQuota, setTierQuota] = useState("100");
  const [tierIsActive, setTierIsActive] = useState(true);
  const [deletingTier, setDeletingTier] = useState<TicketingTierRow | null>(
    null
  );

  // Orders state
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("ALL");
  const [orderSearch, setOrderSearch] = useState("");
  const [proofPreviewOrder, setProofPreviewOrder] =
    useState<TicketingOrderRow | null>(null);
  const [approveOrderTarget, setApproveOrderTarget] =
    useState<TicketingOrderRow | null>(null);
  const [rejectOrderTarget, setRejectOrderTarget] =
    useState<TicketingOrderRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [itemsDialogOrder, setItemsDialogOrder] =
    useState<TicketingOrderRow | null>(null);
  const [voidItemTarget, setVoidItemTarget] = useState<{
    orderId: string;
    item: TicketingOrderItemRow;
  } | null>(null);

  const publicBuyPath = `/events/${eventId}/beli-tiket`;

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let revenue = 0;
    for (const o of initialOrders) {
      if (o.status === "PENDING") pending += 1;
      if (o.status === "APPROVED") {
        approved += 1;
        revenue += o.totalAmount;
      }
      if (o.status === "REJECTED") rejected += 1;
    }
    return {
      all: initialOrders.length,
      pending,
      approved,
      rejected,
      revenue,
    };
  }, [initialOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return initialOrders.filter((order) => {
      if (orderFilter !== "ALL" && order.status !== orderFilter) return false;
      if (!q) return true;
      return (
        order.buyerName.toLowerCase().includes(q) ||
        order.buyerPhone.toLowerCase().includes(q) ||
        order.orderToken.toLowerCase().includes(q) ||
        (order.supportedParticipant?.name.toLowerCase().includes(q) ?? false) ||
        (order.supportedParticipant?.code.toLowerCase().includes(q) ?? false)
      );
    });
  }, [initialOrders, orderFilter, orderSearch]);

  const showSuccess = (text: string) => {
    setFeedback({ type: "success", text });
  };

  const showError = (text: string) => {
    setFeedback({ type: "error", text });
  };

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      showError("Gagal menyalin link ke clipboard.");
    }
  }

  function getAbsoluteUrl(path: string): string {
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }

  async function handleQrisUpload(file: File | null) {
    if (!file) return;
    setUploadingQris(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/events/${eventId}/ticketing/upload`, {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.url) {
        showError(json.error || "Gagal mengunggah gambar QRIS.");
        return;
      }
      setTicketQrisUrl(json.url);
      showSuccess(
        "Gambar QRIS berhasil diunggah. Klik Simpan Pengaturan agar tersimpan permanen."
      );
    } catch {
      showError("Terjadi kesalahan saat mengunggah gambar QRIS.");
    } finally {
      setUploadingQris(false);
    }
  }

  function handleSaveSettings() {
    setFeedback(null);
    startTransition(async () => {
      const res = await saveTicketingSettingsAction(eventId, {
        isTicketingEnabled,
        enableSupporterSchoolVote,
        ticketPaymentInfo,
        ticketQrisUrl,
      });
      if (!res?.ok) {
        showError(res?.error || "Gagal menyimpan pengaturan tiket.");
        return;
      }
      showSuccess("Pengaturan tiket suporter berhasil disimpan.");
      router.refresh();
    });
  }

  function openCreateTier() {
    setEditingTier(null);
    setTierName("");
    setTierPrice("25000");
    setTierQuota("100");
    setTierIsActive(true);
    setTierDialogOpen(true);
  }

  function openEditTier(tier: TicketingTierRow) {
    setEditingTier(tier);
    setTierName(tier.name);
    setTierPrice(String(tier.price));
    setTierQuota(String(tier.quota));
    setTierIsActive(tier.isActive);
    setTierDialogOpen(true);
  }

  function handleSaveTier() {
    const cleanName = tierName.trim();
    const parsedPrice = Math.max(0, Math.floor(Number(tierPrice) || 0));
    const parsedQuota = Math.max(1, Math.floor(Number(tierQuota) || 0));

    if (!cleanName) {
      showError("Nama kategori tiket wajib diisi.");
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const res = editingTier
        ? await updateTicketTierAction(eventId, editingTier.id, {
            name: cleanName,
            price: parsedPrice,
            quota: parsedQuota,
            isActive: tierIsActive,
          })
        : await createTicketTierAction(eventId, {
            name: cleanName,
            price: parsedPrice,
            quota: parsedQuota,
            isActive: tierIsActive,
          });

      if (!res?.ok) {
        showError(res?.error || "Gagal menyimpan kategori tiket.");
        return;
      }
      setTierDialogOpen(false);
      showSuccess(
        editingTier
          ? `Kategori "${cleanName}" berhasil diperbarui.`
          : `Kategori "${cleanName}" berhasil ditambahkan.`
      );
      router.refresh();
    });
  }

  function handleConfirmDeleteTier() {
    if (!deletingTier) return;
    const target = deletingTier;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteTicketTierAction(eventId, target.id);
      if (!res?.ok) {
        showError(res?.error || "Gagal menghapus kategori tiket.");
        return;
      }
      setDeletingTier(null);
      showSuccess(`Kategori "${target.name}" berhasil dihapus.`);
      router.refresh();
    });
  }

  function handleConfirmApproveOrder() {
    if (!approveOrderTarget) return;
    const target = approveOrderTarget;
    setFeedback(null);
    startTransition(async () => {
      const res = await approveTicketOrderAction(eventId, target.id);
      if (!res?.ok) {
        showError(res?.error || "Gagal menyetujui pesanan tiket.");
        return;
      }
      setApproveOrderTarget(null);
      showSuccess(
        `Pesanan atas nama ${target.buyerName} disetujui. E-Ticket QR siap dikirim.`
      );
      router.refresh();
    });
  }

  function handleConfirmRejectOrder() {
    if (!rejectOrderTarget) return;
    const target = rejectOrderTarget;
    setFeedback(null);
    startTransition(async () => {
      const res = await rejectTicketOrderAction(
        eventId,
        target.id,
        rejectReason.trim() || "Bukti pembayaran tidak valid atau belum diterima."
      );
      if (!res?.ok) {
        showError(res?.error || "Gagal menolak pesanan tiket.");
        return;
      }
      setRejectOrderTarget(null);
      setRejectReason("");
      showSuccess(`Pesanan atas nama ${target.buyerName} telah ditolak.`);
      router.refresh();
    });
  }

  function handleConfirmVoidItem() {
    if (!voidItemTarget) return;
    const target = voidItemTarget;
    setFeedback(null);
    startTransition(async () => {
      const res = await voidTicketItemAction(eventId, target.item.id);
      if (!res?.ok) {
        showError(res?.error || "Gagal membatalkan tiket.");
        return;
      }
      setVoidItemTarget(null);
      setItemsDialogOrder(null);
      showSuccess(`Tiket ${target.item.ticketCode} berhasil dibatalkan.`);
      router.refresh();
    });
  }

  function handleOpenWhatsapp(order: TicketingOrderRow) {
    const phone = normalizeWhatsappPhone(order.buyerPhone);
    const ticketUrl = getAbsoluteUrl(`/tiket/${order.orderToken}`);
    const message = buildWhatsappTicketMessage({
      buyerName: order.buyerName,
      eventTitle,
      ticketUrl,
    });
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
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

      {/* Summary KPI strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Menunggu Verifikasi
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
              {counts.pending}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Pesanan Lunas
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {counts.approved}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Total Pendapatan
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B468B]">
              {formatRupiah(counts.revenue)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-white">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Kategori Tiket Aktif
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#2B2F36]">
              {initialTiers.filter((t) => t.isActive).length} /{" "}
              {initialTiers.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="inline-flex flex-wrap rounded-xl border bg-white p-1 shadow-xs">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "settings" ? "default" : "ghost"}
          className={
            activeTab === "settings"
              ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              : "gap-1.5 text-muted-foreground"
          }
          onClick={() => setActiveTab("settings")}
        >
          <Settings2 className="size-4" />
          Pengaturan &amp; Kategori Tiket
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "orders" ? "default" : "ghost"}
          className={
            activeTab === "orders"
              ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              : "gap-1.5 text-muted-foreground"
          }
          onClick={() => setActiveTab("orders")}
        >
          <ShoppingBag className="size-4" />
          Daftar Pesanan &amp; Verifikasi
          {counts.pending > 0 ? (
            <Badge className="ml-0.5 bg-[#D6000D] text-[10px] text-white tabular-nums">
              {counts.pending}
            </Badge>
          ) : null}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "scanner" ? "default" : "ghost"}
          className={
            activeTab === "scanner"
              ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              : "gap-1.5 text-muted-foreground"
          }
          onClick={() => setActiveTab("scanner")}
        >
          <QrCode className="size-4" />
          Scan QR Gate
        </Button>
      </div>

      {/* TAB 1: Pengaturan & Kategori Tiket */}
      {activeTab === "settings" ? (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Pengaturan Penjualan */}
            <Card className="bg-white">
              <CardHeader>
                <CardTitle className="text-base text-[#2B2F36]">
                  Pengaturan Penjualan Tiket
                </CardTitle>
                <CardDescription>
                  Atur status penjualan, informasi pembayaran, dan QRIS untuk
                  suporter.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg border bg-[#F8FAFC] p-3">
                  <Checkbox
                    id="isTicketingEnabled"
                    checked={isTicketingEnabled}
                    onCheckedChange={(checked) =>
                      setIsTicketingEnabled(Boolean(checked))
                    }
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="isTicketingEnabled"
                      className="cursor-pointer font-semibold text-[#2B2F36]"
                    >
                      Buka Penjualan Tiket Online
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Jika aktif, halaman pembelian publik dapat diakses oleh
                      suporter.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-lg border bg-[#F8FAFC] p-3">
                  <Checkbox
                    id="enableSupporterSchoolVote"
                    checked={enableSupporterSchoolVote}
                    onCheckedChange={(checked) =>
                      setEnableSupporterSchoolVote(Boolean(checked))
                    }
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="enableSupporterSchoolVote"
                      className="cursor-pointer font-semibold text-[#2B2F36]"
                    >
                      Aktifkan Vote Suporter Sekolah / Tim Terbanyak
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Pembeli dapat memilih sekolah/tim yang didukung untuk
                      klasemen Suporter Terbanyak.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ticketPaymentInfo">
                    Instruksi Pembayaran / Nomor Rekening
                  </Label>
                  <Textarea
                    id="ticketPaymentInfo"
                    rows={4}
                    placeholder="Contoh: Transfer ke BCA 1234567890 a.n. Panitia Lomba atau scan QRIS di samping. Sertakan bukti transfer."
                    value={ticketPaymentInfo}
                    onChange={(e) => setTicketPaymentInfo(e.target.value)}
                  />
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
              </CardContent>
            </Card>

            {/* QRIS & Link Publik */}
            <Card className="bg-white">
              <CardHeader>
                <CardTitle className="text-base text-[#2B2F36]">
                  QRIS &amp; Link Pembelian Publik
                </CardTitle>
                <CardDescription>
                  Unggah gambar QRIS panitia dan bagikan link pembelian tiket ke
                  suporter.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label>Link Publik Pembelian Tiket</Label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      readOnly
                      value={publicBuyPath}
                      className="bg-[#F8FAFC] font-mono text-xs"
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() =>
                          copyText("public-buy", getAbsoluteUrl(publicBuyPath))
                        }
                      >
                        {copiedKey === "public-buy" ? (
                          <Check className="size-4 text-emerald-600" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                        {copiedKey === "public-buy" ? "Disalin" : "Salin"}
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <a
                          href={publicBuyPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="gap-1.5"
                        >
                          <ExternalLink className="size-4" />
                          Buka
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 border-t pt-4">
                  <Label htmlFor="qris-upload">Gambar QRIS Pembayaran</Label>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="flex h-40 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#F8FAFC]">
                      {ticketQrisUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ticketQrisUrl}
                          alt="Preview QRIS"
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <div className="px-3 text-center text-xs text-muted-foreground">
                          Belum ada gambar QRIS
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Input
                        id="qris-upload"
                        type="file"
                        accept="image/*"
                        disabled={uploadingQris}
                        onChange={(e) =>
                          handleQrisUpload(e.target.files?.[0] ?? null)
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Format PNG/JPG/WebP. Gambar akan tampil otomatis di
                        halaman pembelian tiket suporter.
                      </p>
                      {uploadingQris ? (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-[#2B468B]">
                          <Upload className="size-3.5 animate-pulse" />
                          Mengunggah gambar QRIS...
                        </p>
                      ) : null}
                      {ticketQrisUrl ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-[#D6000D] hover:bg-[#FEF2F2] hover:text-[#D6000D]"
                          onClick={() => setTicketQrisUrl(null)}
                        >
                          Hapus QRIS (simpan pengaturan untuk menerapkan)
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* CRUD TicketTier */}
          <Card className="bg-white">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base text-[#2B2F36]">
                  Kategori Tiket
                </CardTitle>
                <CardDescription>
                  Atur jenis tiket (mis. Reguler, VIP, Suporter Tribun), harga,
                  dan kuota.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={openCreateTier}
                className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
              >
                <Plus className="size-4" />
                Tambah Kategori
              </Button>
            </CardHeader>
            <CardContent>
              {initialTiers.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-[#F8FAFC] p-8 text-center text-sm text-muted-foreground">
                  Belum ada kategori tiket. Klik <strong>Tambah Kategori</strong>{" "}
                  untuk mulai membuka penjualan tiket.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nama Kategori</TableHead>
                        <TableHead className="text-right">Harga</TableHead>
                        <TableHead className="text-right">Kuota</TableHead>
                        <TableHead className="text-right">Terjual</TableHead>
                        <TableHead className="text-right">Sisa</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {initialTiers.map((tier) => {
                        const remaining = Math.max(
                          0,
                          tier.quota - tier.soldCount
                        );
                        return (
                          <TableRow key={tier.id}>
                            <TableCell className="font-semibold text-[#2B2F36]">
                              {tier.name}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {tier.price === 0
                                ? "Gratis"
                                : formatRupiah(tier.price)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {tier.quota}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {tier.soldCount}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium">
                              {remaining}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={
                                  tier.isActive
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : "border-slate-200 bg-slate-100 text-slate-600"
                                }
                              >
                                {tier.isActive ? "Aktif" : "Nonaktif"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditTier(tier)}
                                  title="Edit kategori"
                                >
                                  <Pencil className="size-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-[#D6000D] hover:bg-[#FEF2F2] hover:text-[#D6000D]"
                                  onClick={() => setDeletingTier(tier)}
                                  title="Hapus kategori"
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </div>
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
        </div>
      ) : null}

      {/* TAB 2: Daftar Pesanan & Verifikasi */}
      {activeTab === "orders" ? (
        <div className="space-y-6">
          {/* Klasemen Suporter Terbanyak moved to Juara & Peringkat */}
          {enableSupporterSchoolVote ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2B468B]/20 bg-[#EEF2FA]/60 px-4 py-3 text-sm">
              <div className="flex items-center gap-2 text-[#2B2F36]">
                <Trophy className="size-4 shrink-0 text-[#D6000D]" />
                <span>
                  <strong>Klasemen Suporter Terbanyak</strong> (
                  {supporterLeaderboard.length} sekolah/tim tercatat) kini
                  tampil terpusat di menu <strong>Juara &amp; Peringkat</strong>.
                </span>
              </div>
              <Button asChild size="sm" variant="outline" className="bg-white">
                <a href={`/events/${eventId}/awards`}>
                  Lihat Klasemen Suporter →
                </a>
              </Button>
            </div>
          ) : null}

          <Card className="bg-white">
            <CardHeader className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base text-[#2B2F36]">
                    Daftar Pesanan Tiket
                  </CardTitle>
                  <CardDescription>
                    Periksa bukti pembayaran, setujui pesanan untuk menerbitkan
                    E-Ticket QR, lalu kirim via WhatsApp.
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Cari nama, no HP, atau sekolah..."
                    className="pl-9"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: "ALL", label: `Semua (${counts.all})` },
                    { key: "PENDING", label: `Menunggu (${counts.pending})` },
                    {
                      key: "APPROVED",
                      label: `Disetujui (${counts.approved})`,
                    },
                    { key: "REJECTED", label: `Ditolak (${counts.rejected})` },
                  ] as const
                ).map((item) => (
                  <Button
                    key={item.key}
                    type="button"
                    size="sm"
                    variant={orderFilter === item.key ? "default" : "outline"}
                    className={
                      orderFilter === item.key
                        ? "bg-[#2B468B] text-white hover:bg-[#233A73]"
                        : "bg-white"
                    }
                    onClick={() => setOrderFilter(item.key)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {filteredOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-[#F8FAFC] p-8 text-center text-sm text-muted-foreground">
                  Tidak ada pesanan tiket yang cocok dengan filter saat ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pembeli</TableHead>
                        <TableHead>Pesanan &amp; Dukungan</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredOrders.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="align-top">
                            <p className="font-semibold text-[#2B2F36]">
                              {order.buyerName}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {order.buyerPhone}
                            </p>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {formatDateTime(order.createdAt)}
                            </p>
                          </TableCell>
                          <TableCell className="align-top">
                            <div className="space-y-1 text-xs">
                              {order.itemsSummary.map((line, i) => (
                                <p key={`${order.id}-${i}`}>
                                  <span className="font-semibold">
                                    {line.qty}x
                                  </span>{" "}
                                  {line.tierName}
                                </p>
                              ))}
                              {order.supportedParticipant ? (
                                <Badge
                                  variant="outline"
                                  className="mt-1 border-[#2B468B]/30 bg-[#F8FAFC] text-[11px] text-[#2B468B]"
                                >
                                  Dukung: {order.supportedParticipant.code} —{" "}
                                  {order.supportedParticipant.name}
                                </Badge>
                              ) : null}
                              {order.status === "REJECTED" &&
                              order.rejectionReason ? (
                                <p className="mt-1 text-[#D6000D]">
                                  Alasan: {order.rejectionReason}
                                </p>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="align-top text-right font-semibold tabular-nums">
                            {order.totalAmount === 0
                              ? "Gratis"
                              : formatRupiah(order.totalAmount)}
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge
                              variant="outline"
                              className={getOrderStatusBadgeClass(order.status)}
                            >
                              {ORDER_STATUS_LABELS[order.status] ??
                                order.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="align-top text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              {order.paymentProofUrl ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="gap-1"
                                  onClick={() => setProofPreviewOrder(order)}
                                >
                                  <Eye className="size-3.5" />
                                  Bukti
                                </Button>
                              ) : null}

                              {order.status === "PENDING" ? (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700"
                                    onClick={() => setApproveOrderTarget(order)}
                                  >
                                    <CheckCircle2 className="size-3.5" />
                                    Setujui
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    className="gap-1 bg-[#D6000D] text-white hover:bg-[#B91C1C]"
                                    onClick={() => {
                                      setRejectOrderTarget(order);
                                      setRejectReason("");
                                    }}
                                  >
                                    <XCircle className="size-3.5" />
                                    Tolak
                                  </Button>
                                </>
                              ) : null}

                              {order.status === "APPROVED" ? (
                                <>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="gap-1"
                                    onClick={() =>
                                      copyText(
                                        `order-${order.id}`,
                                        getAbsoluteUrl(
                                          `/tiket/${order.orderToken}`
                                        )
                                      )
                                    }
                                  >
                                    {copiedKey === `order-${order.id}` ? (
                                      <Check className="size-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="size-3.5" />
                                    )}
                                    {copiedKey === `order-${order.id}`
                                      ? "Tersalin"
                                      : "Salin Link Tiket"}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="gap-1 bg-[#25D366] text-white hover:bg-[#1FB858]"
                                    onClick={() => handleOpenWhatsapp(order)}
                                  >
                                    <MessageCircle className="size-3.5" />
                                    Kirim via WhatsApp
                                  </Button>
                                  {order.items.length > 0 ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setItemsDialogOrder(order)}
                                    >
                                      Detail ({order.items.length})
                                    </Button>
                                  ) : null}
                                </>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* TAB 3: Scan QR Gate */}
      {activeTab === "scanner" ? (
        <TicketGateScanner eventId={eventId} mode="panitia" />
      ) : null}

      {/* Dialog: Add/Edit TicketTier */}
      <Dialog open={tierDialogOpen} onOpenChange={setTierDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#2B2F36]">
              {editingTier ? "Edit Kategori Tiket" : "Tambah Kategori Tiket"}
            </DialogTitle>
            <DialogDescription>
              Tentukan nama kategori, harga satuan (0 untuk gratis), dan batas
              kuota penjualan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tier-name">Nama Kategori</Label>
              <Input
                id="tier-name"
                placeholder="Contoh: Suporter Reguler / VIP Tribun"
                value={tierName}
                onChange={(e) => setTierName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tier-price">Harga (Rp)</Label>
                <Input
                  id="tier-price"
                  type="number"
                  min={0}
                  step={1000}
                  value={tierPrice}
                  onChange={(e) => setTierPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tier-quota">Kuota</Label>
                <Input
                  id="tier-quota"
                  type="number"
                  min={editingTier ? Math.max(1, editingTier.soldCount) : 1}
                  value={tierQuota}
                  onChange={(e) => setTierQuota(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <Checkbox
                id="tier-active"
                checked={tierIsActive}
                onCheckedChange={(checked) => setTierIsActive(Boolean(checked))}
              />
              <Label htmlFor="tier-active" className="cursor-pointer">
                Aktif (tampil di halaman pembelian publik)
              </Label>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setTierDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleSaveTier}
              className="bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              {isPending ? "Menyimpan..." : "Simpan Kategori"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Delete TicketTier confirmation */}
      <ConfirmDialog
        open={Boolean(deletingTier)}
        onOpenChange={(open) => {
          if (!open) setDeletingTier(null);
        }}
        title="Hapus Kategori Tiket?"
        description={
          <>
            Apakah Anda yakin ingin menghapus kategori{" "}
            <strong>{deletingTier?.name}</strong>? Kategori yang sudah memiliki
            tiket terjual tidak dapat dihapus.
          </>
        }
        confirmLabel="Ya, Hapus"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDeleteTier}
      />

      {/* Dialog: Preview payment proof */}
      <Dialog
        open={Boolean(proofPreviewOrder)}
        onOpenChange={(open) => {
          if (!open) setProofPreviewOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#2B2F36]">
              Bukti Pembayaran — {proofPreviewOrder?.buyerName}
            </DialogTitle>
            <DialogDescription>
              Total:{" "}
              <strong>
                {proofPreviewOrder
                  ? formatRupiah(proofPreviewOrder.totalAmount)
                  : "-"}
              </strong>{" "}
              · WA: {proofPreviewOrder?.buyerPhone}
            </DialogDescription>
          </DialogHeader>
          {proofPreviewOrder?.paymentProofUrl ? (
            <div className="max-h-[65vh] overflow-auto rounded-xl border bg-[#F8FAFC] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proofPreviewOrder.paymentProofUrl}
                alt={`Bukti bayar ${proofPreviewOrder.buyerName}`}
                className="mx-auto max-h-[60vh] w-auto rounded-lg object-contain"
              />
            </div>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setProofPreviewOrder(null)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Approve order confirmation */}
      <ConfirmDialog
        open={Boolean(approveOrderTarget)}
        onOpenChange={(open) => {
          if (!open) setApproveOrderTarget(null);
        }}
        title="Setujui Pesanan Tiket?"
        description={
          <>
            Setujui pembayaran dari{" "}
            <strong>{approveOrderTarget?.buyerName}</strong> sebesar{" "}
            <strong>
              {approveOrderTarget
                ? formatRupiah(approveOrderTarget.totalAmount)
                : "-"}
            </strong>
            ? Sistem akan mengurangi kuota dan menerbitkan E-Ticket ber-QR Code
            secara otomatis.
          </>
        }
        confirmLabel="Ya, Setujui"
        loading={isPending}
        onConfirm={handleConfirmApproveOrder}
      />

      {/* Dialog: Reject order with reason */}
      <Dialog
        open={Boolean(rejectOrderTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRejectOrderTarget(null);
            setRejectReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#2B2F36]">
              Tolak Pesanan Tiket
            </DialogTitle>
            <DialogDescription>
              Berikan alasan penolakan untuk pesanan{" "}
              <strong>{rejectOrderTarget?.buyerName}</strong>. Alasan ini akan
              tampil di halaman status pesanan pembeli.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-reason">Alasan Penolakan</Label>
            <Textarea
              id="reject-reason"
              rows={3}
              placeholder="Contoh: Nominal transfer tidak sesuai / bukti transfer buram."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={() => setRejectOrderTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              className="bg-[#D6000D] text-white hover:bg-[#B91C1C]"
              onClick={handleConfirmRejectOrder}
            >
              {isPending ? "Memproses..." : "Tolak Pesanan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Ticket items list for approved order */}
      <Dialog
        open={Boolean(itemsDialogOrder)}
        onOpenChange={(open) => {
          if (!open) setItemsDialogOrder(null);
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-[#2B2F36]">
              Daftar E-Ticket — {itemsDialogOrder?.buyerName}
            </DialogTitle>
            <DialogDescription>
              Pantau status check-in tiap lembar tiket atau batalkan tiket jika
              diperlukan.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Kategori</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itemsDialogOrder?.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs font-bold">
                      {item.ticketCode}
                    </TableCell>
                    <TableCell className="text-xs">{item.tierName}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={getItemStatusBadgeClass(item.status)}
                      >
                        {TICKET_ITEM_STATUS_LABELS[item.status] ?? item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {item.status === "ACTIVE" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 text-xs text-[#D6000D] hover:bg-[#FEF2F2] hover:text-[#D6000D]"
                          onClick={() =>
                            setVoidItemTarget({
                              orderId: itemsDialogOrder.id,
                              item,
                            })
                          }
                        >
                          <Ban className="size-3.5" />
                          Void
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {item.usedAt ? formatDateTime(item.usedAt) : "-"}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setItemsDialogOrder(null)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Confirm Void Ticket Item */}
      <ConfirmDialog
        open={Boolean(voidItemTarget)}
        onOpenChange={(open) => {
          if (!open) setVoidItemTarget(null);
        }}
        title="Batalkan Tiket Ini?"
        description={
          <>
            Tiket dengan kode{" "}
            <strong className="font-mono">
              {voidItemTarget?.item.ticketCode}
            </strong>{" "}
            akan ditandai <strong>Dibatalkan (VOID)</strong> dan tidak dapat
            digunakan untuk check-in di gate.
          </>
        }
        confirmLabel="Ya, Batalkan Tiket"
        destructive
        loading={isPending}
        onConfirm={handleConfirmVoidItem}
      />
    </div>
  );
}
