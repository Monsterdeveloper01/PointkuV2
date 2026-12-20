import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Calendar, Lock, Ticket } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { TICKET_MODULE_SLUG } from "@/modules/ticketing";
import { PublicTicketBuyForm } from "@/components/public-ticket-buy-form";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Beli Tiket Suporter — PointKu",
  description: "Pemesanan tiket suporter resmi dengan E-Ticket QR Code.",
};

function formatEventDate(start: Date | null, end: Date | null): string {
  if (!start) return "Jadwal menyusul";
  const fmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" });
  if (!end || start.toDateString() === end.toDateString()) {
    return fmt.format(start);
  }
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export default async function PublicBuyTicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const event = await prisma.event.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      eventDate: true,
      eventEndDate: true,
      isTicketingEnabled: true,
      ticketPaymentInfo: true,
      ticketQrisUrl: true,
      enableSupporterSchoolVote: true,
      modules: {
        where: { module: { slug: TICKET_MODULE_SLUG } },
        select: { id: true },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const hasTicketingModule = event.modules.length > 0;
  const eventDateLabel = formatEventDate(event.eventDate, event.eventEndDate);

  if (!hasTicketingModule || !event.isTicketingEnabled) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
        <Card className="w-full max-w-md border-border/80 bg-white text-center shadow-sm">
          <CardContent className="space-y-4 py-10">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#2B468B]/10 text-[#2B468B]">
              <Lock className="size-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#2B2F36]">
                {event.title}
              </h1>
              <p className="text-sm font-medium text-[#2B2F36]">
                Penjualan tiket belum dibuka oleh panitia.
              </p>
              <p className="text-xs text-muted-foreground">
                Silakan cek kembali halaman ini nanti atau hubungi panitia
                penyelenggara event.
              </p>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  const [tiers, participants] = await Promise.all([
    prisma.ticketTier.findMany({
      where: { eventId: event.id, isActive: true },
      orderBy: [{ price: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        price: true,
        quota: true,
        soldCount: true,
      },
    }),
    event.enableSupporterSchoolVote
      ? prisma.participant.findMany({
          where: { eventId: event.id },
          orderBy: [{ code: "asc" }, { name: "asc" }],
          select: {
            id: true,
            code: true,
            name: true,
            category: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      {/* Branded header */}
      <header className="relative bg-[#2B468B] text-white shadow-sm">
        <div className="absolute inset-x-0 bottom-0 h-1 bg-[#D6000D]" />
        <div className="mx-auto max-w-2xl px-4 py-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/85">
            <Ticket className="size-4" />
            <span>Pembelian Tiket Resmi • PointKu</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">
            {event.title}
          </h1>
          <div className="mt-2 flex items-center gap-1.5 text-sm text-white/90">
            <Calendar className="size-4 shrink-0" />
            <span>{eventDateLabel}</span>
          </div>
          {event.description && (
            <p className="mt-2 text-sm text-white/80">{event.description}</p>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-6">
        <PublicTicketBuyForm
          eventId={event.id}
          eventTitle={event.title}
          eventDateLabel={eventDateLabel}
          ticketPaymentInfo={event.ticketPaymentInfo}
          ticketQrisUrl={event.ticketQrisUrl}
          enableSupporterSchoolVote={event.enableSupporterSchoolVote}
          tiers={tiers}
          participants={participants.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            categoryName: p.category.name,
          }))}
        />
      </div>
    </main>
  );
}
