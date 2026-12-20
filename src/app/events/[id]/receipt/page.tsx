import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, ReceiptText } from "lucide-react";
import { PrintReportButton } from "@/components/print-report-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { formatRupiah } from "@/core/cart";
import { PAYMENT_BANK_INFO } from "@/core/payments/config";
import {
  formatReceiptNumber,
  terbilangRupiah,
} from "@/core/payments/receipt";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function formatDateId(date: Date | null | undefined): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
  }).format(date);
}

export default async function EventReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ addonOrderId?: string }>;
}) {
  const { id } = await params;
  const { addonOrderId } = await searchParams;
  const user = await requireUser(`/events/${id}/receipt`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      user: { select: { name: true, email: true, organizationName: true } },
      modules: {
        include: { module: { select: { id: true, name: true, price: true } } },
      },
      addonOrders: addonOrderId
        ? { where: { id: addonOrderId }, take: 1 }
        : { where: { paymentStatus: "APPROVED" } },
    },
  });

  if (!event) {
    notFound();
  }

  const isAddon = Boolean(addonOrderId);
  const addonOrder = isAddon ? event.addonOrders[0] ?? null : null;
  if (isAddon && !addonOrder) {
    notFound();
  }

  const isApproved = isAddon
    ? addonOrder?.paymentStatus === "APPROVED"
    : event.paymentStatus === "APPROVED" || event.status === "ACTIVE";

  if (!isApproved) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
        <Card className="w-full max-w-md bg-white text-center shadow-sm">
          <CardContent className="space-y-4 py-10">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Clock className="size-7" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-[#2B2F36]">
                Kuitansi Belum Tersedia
              </h1>
              <p className="text-sm text-muted-foreground">
                Kuitansi resmi hanya diterbitkan setelah pembayaran diverifikasi
                dan disetujui oleh admin PointKu.
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={isAddon ? `/events/${event.id}/modules/add` : `/events/${event.id}/payment`}>
                Kembali ke Pembayaran
              </Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  // Build line items
  let lineItems: { name: string; desc: string; price: number }[] = [];
  let totalAmount = 0;
  let paidDate: Date | null = null;
  let senderName: string | null = null;
  let receiptNo = "";

  if (isAddon && addonOrder) {
    receiptNo = formatReceiptNumber(
      addonOrder.id,
      addonOrder.reviewedAt ?? addonOrder.uploadedAt,
      "ADDON"
    );
    totalAmount = addonOrder.totalPrice;
    paidDate = addonOrder.reviewedAt ?? addonOrder.uploadedAt;
    senderName = addonOrder.senderName;
    lineItems = addonOrder.moduleNames.map((name) => ({
      name,
      desc: "Penambahan Modul (Add-on)",
      price:
        addonOrder.moduleNames.length === 1
          ? addonOrder.totalPrice
          : Math.round(addonOrder.totalPrice / addonOrder.moduleNames.length),
    }));
  } else {
    // Subtract approved add-on totals so initial receipt shows initial purchase cleanly
    const approvedAddons = event.addonOrders.filter(
      (o) => o.paymentStatus === "APPROVED"
    );
    const addonModuleIdSet = new Set(approvedAddons.flatMap((o) => o.moduleIds));
    const initialModules = event.modules.filter(
      (em) => !addonModuleIdSet.has(em.module.id)
    );
    const modulesForReceipt =
      initialModules.length > 0 ? initialModules : event.modules;

    lineItems = modulesForReceipt.map((em) => ({
      name: em.module.name,
      desc: `Lisensi per-event — ${event.title}`,
      price: em.module.price,
    }));
    const sumItems = lineItems.reduce((acc, it) => acc + it.price, 0);
    totalAmount = sumItems > 0 ? sumItems : event.totalPrice;
    paidDate = event.paymentReviewedAt ?? event.paymentUploadedAt ?? event.createdAt;
    senderName = event.paymentSenderName;
    receiptNo = formatReceiptNumber(event.id, paidDate, "EVENT");
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-14 print:min-h-0 print:bg-white print:pb-0">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          html, body {
            width: 210mm;
            height: 297mm;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .receipt-shell {
            max-width: none !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .receipt-paper {
            width: 210mm !important;
            min-height: 297mm !important;
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            display: flex !important;
            flex-direction: column !important;
          }
          .receipt-inner {
            padding: 16mm 18mm 14mm !important;
            flex: 1 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
          }
        }
      `}</style>

      {/* Top Action Bar (hidden when printing) */}
      <header className="no-print sticky top-0 z-20 border-b bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <Button asChild variant="ghost" size="sm" className="gap-1.5">
            <Link
              href={
                isAddon
                  ? `/events/${event.id}/modules/add`
                  : `/events/${event.id}/payment`
              }
            >
              <ArrowLeft className="size-4" />
              Kembali
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Ukuran A4 Portrait · Siap Cetak / PDF
            </span>
            <PrintReportButton label="Cetak / Download PDF" />
          </div>
        </div>
      </header>

      <main className="receipt-shell mx-auto max-w-[820px] px-4 pt-8 sm:px-6">
        <article className="receipt-paper relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Brand Accent Top Bar */}
          <div className="flex h-2 w-full">
            <div className="flex-1 bg-[#2B468B]" />
            <div className="w-24 bg-[#D6000D]" />
          </div>

          <div className="receipt-inner flex flex-col px-6 py-8 sm:px-10 sm:py-10">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-6 pb-6">
              <div className="flex items-center gap-3.5">
                <Image
                  src="/brand/icon-favicon.png"
                  alt="Logo PointKu"
                  width={48}
                  height={48}
                  className="size-12 rounded-xl border border-slate-100 bg-white object-contain p-0.5"
                />
                <div>
                  <p className="text-2xl font-extrabold leading-none tracking-tight text-[#2B2F36]">
                    Point<span className="text-[#2B468B]">Ku</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Platform Penilaian Lomba Modular
                  </p>
                  <p className="text-[11px] font-medium text-[#2B468B]">
                    https://pointku.my.id
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-[0.14em] text-[#2B468B]">
                  <ReceiptText className="size-4" />
                  Kuitansi Resmi
                </div>
                <p className="mt-1.5 text-xs font-semibold tabular-nums tracking-wider text-slate-700">
                  {receiptNo}
                </p>
                <div className="mt-2.5 flex sm:justify-end">
                  <Badge className="gap-1 rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-bold tracking-wider text-white hover:bg-emerald-600">
                    <CheckCircle2 className="size-3.5" />
                    LUNAS
                  </Badge>
                </div>
              </div>
            </div>

            {/* Subtle Divider */}
            <div className="h-px w-full bg-slate-200" />

            {/* Info Grid */}
            <div className="mt-6 grid gap-5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-5 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Telah Diterima Dari
                </p>
                <p className="text-[15px] font-bold capitalize text-[#2B2F36]">
                  {event.user?.name ?? user.name}
                </p>
                {event.user?.organizationName || user.organizationName ? (
                  <p className="text-xs font-medium text-slate-600">
                    {event.user?.organizationName ?? user.organizationName}
                  </p>
                ) : null}
                <p className="text-xs text-slate-500">
                  {event.user?.email ?? user.email}
                </p>
                {senderName ? (
                  <p className="pt-1.5 text-xs text-slate-500">
                    Pengirim rekening:{" "}
                    <span className="font-semibold text-[#2B2F36]">
                      {senderName}
                    </span>
                  </p>
                ) : null}
              </div>

              <div className="space-y-1 sm:border-l sm:border-slate-200/80 sm:pl-5 sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Detail Transaksi
                </p>
                <p className="text-[15px] font-bold text-[#2B2F36]">
                  {event.title}
                </p>
                <p className="text-xs text-slate-600">
                  {isAddon ? "Pembelian Modul Add-on" : "Aktivasi Event Baru"}
                </p>
                <p className="text-xs text-slate-500">
                  Tanggal Lunas:{" "}
                  <span className="font-semibold text-[#2B2F36]">
                    {formatDateId(paidDate)}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Transfer {PAYMENT_BANK_INFO.bankName} ·{" "}
                  <span className="font-medium text-slate-700">
                    {PAYMENT_BANK_INFO.accountHolder}
                  </span>
                </p>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="mt-7 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#2B468B] text-[11px] font-semibold uppercase tracking-[0.1em] text-white">
                    <th className="w-12 px-4 py-3 text-center">No</th>
                    <th className="px-4 py-3">Uraian / Modul</th>
                    <th className="w-40 px-4 py-3 text-right">Jumlah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {lineItems.map((item, idx) => (
                    <tr
                      key={`${item.name}-${idx}`}
                      className={idx % 2 === 1 ? "bg-slate-50/60" : "bg-white"}
                    >
                      <td className="px-4 py-3.5 text-center text-xs font-medium tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#2B2F36]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.desc}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-sm font-semibold tabular-nums text-[#2B2F36]">
                        {formatRupiah(item.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Summary Strip (no vertical border clash) */}
              <div className="flex items-center justify-between gap-4 border-t-2 border-[#2B468B] bg-[#EEF2FA] px-5 py-4">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#2B468B]">
                  Total Dibayar
                </span>
                <span className="text-xl font-extrabold tabular-nums tracking-tight text-[#2B468B]">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </div>

            {/* Terbilang Callout */}
            <div className="mt-4 rounded-r-lg border border-l-4 border-slate-200 border-l-[#2B468B] bg-[#F8FAFC] px-4 py-3 text-xs">
              <span className="font-semibold uppercase tracking-wider text-slate-500">
                Terbilang:
              </span>{" "}
              <span className="font-semibold italic text-[#2B2F36]">
                &ldquo;{terbilangRupiah(totalAmount)}&rdquo;
              </span>
            </div>

            {/* Official Footer (anchored to bottom of A4 on print) */}
            <footer className="mt-auto pt-12">
              <div className="flex flex-col justify-between gap-6 border-t border-slate-200 pt-6 sm:flex-row sm:items-end">
                <div className="max-w-md space-y-1.5 text-[11px] leading-relaxed text-slate-500">
                  <p className="font-semibold text-slate-700">
                    Bukti Pembayaran Elektronik Sah
                  </p>
                  <p>
                    Kuitansi ini diterbitkan secara otomatis oleh sistem PointKu
                    setelah verifikasi pembayaran berhasil dan sah tanpa tanda
                    tangan basah.
                  </p>
                  <p>
                    Kebijakan &amp; ketentuan layanan:{" "}
                    <Link
                      href="/kebijakan"
                      className="font-medium text-[#2B468B] no-underline hover:underline"
                    >
                      pointku.my.id/kebijakan
                    </Link>
                  </p>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <div className="inline-flex flex-col items-start rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 sm:items-end">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-700">
                      Terverifikasi &amp; Lunas
                    </span>
                    <span className="mt-0.5 text-sm font-bold text-[#2B2F36]">
                      PointKu
                    </span>
                    <span className="text-[11px] text-slate-600">
                      {PAYMENT_BANK_INFO.accountHolder}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between text-[10px] text-slate-400">
                <span>Dokumen Resmi · {receiptNo}</span>
                <span>pointku.my.id</span>
              </div>
            </footer>
          </div>
        </article>
      </main>
    </div>
  );
}
