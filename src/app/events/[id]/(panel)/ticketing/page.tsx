import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PlusCircle, Ticket } from "lucide-react";
import {
  TicketingManager,
  type SupporterLeaderboardRow,
  type TicketingOrderRow,
} from "@/components/ticketing-manager";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import { prisma } from "@/lib/prisma";
import {
  parseOrderItemsSummary,
  TICKET_MODULE_SLUG,
} from "@/modules/ticketing";

export const dynamic = "force-dynamic";

export default async function EventTicketingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/ticketing`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      title: true,
      status: true,
      paymentStatus: true,
      isTicketingEnabled: true,
      ticketPaymentInfo: true,
      ticketQrisUrl: true,
      enableSupporterSchoolVote: true,
      modules: {
        where: { module: { slug: TICKET_MODULE_SLUG } },
        take: 1,
        select: { id: true },
      },
    },
  });

  if (!event) {
    notFound();
  }

  if (!isEventPaymentUnlocked(event)) {
    redirect(`/events/${event.id}/payment`);
  }

  const hasTicketing = event.modules.length > 0;

  if (!hasTicketing) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#2B2F36]">
            <Ticket className="size-6 text-[#2B468B]" />
            Tiket Suporter &amp; QR Gate
          </h1>
          <p className="text-sm text-muted-foreground">
            Jual tiket suporter online dengan verifikasi bukti bayar, kirim
            E-Ticket ber-QR Code otomatis, dan check-in cepat di pintu masuk.
          </p>
        </div>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Modul Tiket Suporter &amp; QR Gate Belum Aktif</CardTitle>
            <CardDescription>
              Aktifkan add-on <strong>Tiket Suporter, QR Gate &amp; Kotak Protes</strong>{" "}
              untuk membuka penjualan tiket online, verifikasi pembayaran, scan
              QR check-in di gate, klasemen suporter terbanyak, dan kotak protes
              digital.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              asChild
              className="gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
            >
              <Link href={`/events/${event.id}/modules/add`}>
                <PlusCircle className="size-4" />
                Aktifkan Add-on Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [tiers, orders] = await Promise.all([
    prisma.ticketTier.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        price: true,
        quota: true,
        soldCount: true,
        isActive: true,
      },
    }),
    prisma.ticketOrder.findMany({
      where: { eventId: event.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderToken: true,
        buyerName: true,
        buyerPhone: true,
        buyerEmail: true,
        totalAmount: true,
        itemsSummary: true,
        paymentProofUrl: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
        supportedParticipant: {
          select: {
            id: true,
            code: true,
            name: true,
            category: { select: { name: true } },
          },
        },
        items: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            tierId: true,
            ticketCode: true,
            ticketToken: true,
            status: true,
            usedAt: true,
            tier: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const mappedOrders: TicketingOrderRow[] = orders.map((order) => ({
    id: order.id,
    orderToken: order.orderToken,
    buyerName: order.buyerName,
    buyerPhone: order.buyerPhone,
    buyerEmail: order.buyerEmail,
    totalAmount: order.totalAmount,
    itemsSummary: parseOrderItemsSummary(order.itemsSummary),
    paymentProofUrl: order.paymentProofUrl,
    status: order.status,
    rejectionReason: order.rejectionReason,
    reviewedAt: order.reviewedAt ? order.reviewedAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
    supportedParticipant: order.supportedParticipant
      ? {
          id: order.supportedParticipant.id,
          code: order.supportedParticipant.code,
          name: order.supportedParticipant.name,
          categoryName: order.supportedParticipant.category.name,
        }
      : null,
    items: order.items.map((item) => ({
      id: item.id,
      tierId: item.tierId,
      tierName: item.tier.name,
      ticketCode: item.ticketCode,
      ticketToken: item.ticketToken,
      status: item.status,
      usedAt: item.usedAt ? item.usedAt.toISOString() : null,
    })),
  }));

  // Aggregate supporter leaderboard from APPROVED orders' non-VOID ticket items (ACTIVE + USED)
  const leaderboardMap = new Map<string, SupporterLeaderboardRow>();
  for (const order of orders) {
    if (order.status !== "APPROVED" || !order.supportedParticipant) continue;
    const validCount = order.items.filter(
      (i) => i.status === "ACTIVE" || i.status === "USED"
    ).length;
    if (validCount <= 0) continue;

    const p = order.supportedParticipant;
    const existing = leaderboardMap.get(p.id);
    if (existing) {
      existing.ticketCount += validCount;
    } else {
      leaderboardMap.set(p.id, {
        participantId: p.id,
        code: p.code,
        name: p.name,
        categoryName: p.category.name,
        ticketCount: validCount,
      });
    }
  }

  const supporterLeaderboard = [...leaderboardMap.values()].sort(
    (a, b) => b.ticketCount - a.ticketCount || a.code.localeCompare(b.code)
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#2B2F36]">
          <Ticket className="size-6 text-[#2B468B]" />
          Tiket Suporter &amp; QR Gate
        </h1>
        <p className="text-sm text-muted-foreground">
          Kelola kategori tiket, verifikasi bukti transfer suporter, kirim
          E-Ticket via WhatsApp, dan lakukan scan QR check-in di gate masuk.
        </p>
      </div>

      <TicketingManager
        eventId={event.id}
        eventTitle={event.title}
        initialSettings={{
          isTicketingEnabled: event.isTicketingEnabled,
          ticketPaymentInfo: event.ticketPaymentInfo ?? "",
          ticketQrisUrl: event.ticketQrisUrl,
          enableSupporterSchoolVote: event.enableSupporterSchoolVote,
        }}
        initialTiers={tiers}
        initialOrders={mappedOrders}
        supporterLeaderboard={supporterLeaderboard}
      />
    </div>
  );
}
