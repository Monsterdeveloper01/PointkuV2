import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  Clock,
  Ticket,
  XCircle,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  isValidTokenFormat,
  parseOrderItemsSummary,
} from "@/modules/ticketing";
import { CopyCurrentLinkButton } from "@/components/copy-current-link-button";
import { ETicketCardList } from "@/components/eticket-card-list";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "E-Ticket Suporter — PointKu",
  description: "Halaman E-Ticket privat dan status pesanan tiket suporter.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

function formatEventDate(start: Date | null, end: Date | null): string {
  if (!start) return "Jadwal menyusul";
  const fmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" });
  if (!end || start.toDateString() === end.toDateString()) {
    return fmt.format(start);
  }
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

function formatRupiah(amount: number): string {
  if (amount <= 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function InvalidOrderView() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <Card className="w-full max-w-md border-border/80 bg-white text-center shadow-sm">
        <CardContent className="space-y-4 py-10">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-[#D6000D]">
            <AlertCircle className="size-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-[#2B2F36]">
              Tiket Tidak Ditemukan
            </h1>
            <p className="text-sm text-muted-foreground">
              Link E-Ticket tidak valid atau pesanan tidak ditemukan.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Pastikan Anda membuka link lengkap yang diberikan saat memesan tiket
            atau dari pesan WhatsApp panitia.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default async function TicketOrderPage({
  params,
}: {
  params: Promise<{ orderToken: string }>;
}) {
  const { orderToken: rawToken } = await params;
  const orderToken = rawToken.trim();

  if (!isValidTokenFormat(orderToken)) {
    return <InvalidOrderView />;
  }

  const order = await prisma.ticketOrder.findUnique({
    where: { orderToken },
    include: {
      event: {
        select: {
          id: true,
          title: true,
          eventDate: true,
          eventEndDate: true,
        },
      },
      supportedParticipant: {
        select: { code: true, name: true },
      },
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          tier: { select: { name: true } },
        },
      },
    },
  });

  if (!order) {
    return <InvalidOrderView />;
  }

  const eventDateLabel = formatEventDate(
    order.event.eventDate,
    order.event.eventEndDate
  );
  const itemsSummary = parseOrderItemsSummary(order.itemsSummary);
  const supportedSchool = order.supportedParticipant
    ? `${order.supportedParticipant.code} — ${order.supportedParticipant.name}`
    : null;

  return (
    <main className="min-h-screen bg-[#F8FAFC] pb-14">
      <header className="relative bg-[#2B468B] text-white shadow-sm">
        <div className="absolute inset-x-0 bottom-0 h-1 bg-[#D6000D]" />
        <div className="mx-auto max-w-lg px-4 py-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/85">
            <Ticket className="size-4" />
            <span>Status Pesanan & E-Ticket</span>
          </div>
          <h1 className="mt-1.5 text-xl font-extrabold leading-snug">
            {order.event.title}
          </h1>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-white/85">
            <Calendar className="size-3.5 shrink-0" />
            <span>{eventDateLabel}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-lg space-y-5 px-4 pt-6">
        {order.status === "PENDING" && (
          <Card className="border-amber-200 bg-white shadow-sm">
            <CardContent className="space-y-4 py-8 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <Clock className="size-7" />
              </div>
              <div className="space-y-1.5">
                <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50">
                  Menunggu Verifikasi
                </Badge>
                <h2 className="text-lg font-bold text-[#2B2F36]">
                  Menunggu verifikasi pembayaran panitia
                </h2>
                <p className="text-sm text-muted-foreground">
                  Pesanan atas nama <strong>{order.buyerName}</strong> telah
                  kami terima. Setelah panitia menyetujui pembayaran Anda, QR
                  Code E-Ticket akan otomatis muncul di halaman ini.
                </p>
              </div>

              <div className="rounded-xl border border-border/80 bg-[#F8FAFC] p-4 text-left text-sm">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ringkasan Pesanan
                </p>
                <div className="space-y-1.5">
                  {itemsSummary.map((row) => (
                    <div
                      key={row.tierId}
                      className="flex items-center justify-between"
                    >
                      <span className="text-[#2B2F36]">
                        {row.tierName} × {row.qty}
                      </span>
                      <span className="font-medium tabular-nums text-[#2B2F36]">
                        {formatRupiah(row.subtotal)}
                      </span>
                    </div>
                  ))}
                  <div className="my-2 border-t border-border/80" />
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-[#2B2F36]">Total</span>
                    <span className="tabular-nums text-[#2B468B]">
                      {formatRupiah(order.totalAmount)}
                    </span>
                  </div>
                </div>
                {supportedSchool && (
                  <p className="mt-2.5 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                    Dukungan tim: <strong>{supportedSchool}</strong>
                  </p>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                <CopyCurrentLinkButton
                  label="Salin Link Pesanan / Pendaftaran"
                  copiedLabel="Link Pesanan Tersalin!"
                  path={`/tiket/${order.orderToken}`}
                />
                <p className="text-xs text-muted-foreground">
                  Simpan link halaman ini agar Anda dapat memeriksa status atau
                  mengunduh E-Ticket kapan saja.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {order.status === "REJECTED" && (
          <Card className="border-red-200 bg-white shadow-sm">
            <CardContent className="space-y-4 py-8 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-50 text-[#D6000D]">
                <XCircle className="size-7" />
              </div>
              <div className="space-y-1.5">
                <Badge className="bg-red-50 text-[#D6000D] hover:bg-red-50">
                  Pesanan Ditolak
                </Badge>
                <h2 className="text-lg font-bold text-[#2B2F36]">
                  Pembayaran Tidak Dapat Diverifikasi
                </h2>
                <p className="text-sm text-muted-foreground">
                  Maaf, pesanan atas nama <strong>{order.buyerName}</strong>{" "}
                  ditolak oleh panitia.
                </p>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-left">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#D6000D]">
                  Alasan Penolakan
                </p>
                <p className="mt-1 text-sm text-[#2B2F36]">
                  {order.rejectionReason ||
                    "Bukti pembayaran tidak valid atau tidak sesuai nominal."}
                </p>
              </div>

              <Button
                asChild
                className="w-full rounded-xl bg-[#2B468B] font-semibold text-white hover:bg-[#223973]"
              >
                <Link href={`/events/${order.event.id}/beli-tiket`}>
                  Pesan Ulang Tiket
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {order.status === "APPROVED" && (
          <>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm text-emerald-900">
              Pembayaran telah <strong>disetujui</strong>. Berikut{" "}
              <strong>{order.items.length}</strong> E-Ticket resmi Anda.
            </div>

            <ETicketCardList
              eventTitle={order.event.title}
              eventDateLabel={eventDateLabel}
              buyerName={order.buyerName}
              supportedSchool={supportedSchool}
              items={order.items.map((item) => ({
                id: item.id,
                ticketToken: item.ticketToken,
                ticketCode: item.ticketCode,
                tierName: item.tier.name,
                status: item.status,
                usedAtIso: item.usedAt ? item.usedAt.toISOString() : null,
              }))}
            />
          </>
        )}
      </div>
    </main>
  );
}
