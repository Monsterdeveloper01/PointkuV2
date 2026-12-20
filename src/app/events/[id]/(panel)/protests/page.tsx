import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MessageSquareWarning, PlusCircle } from "lucide-react";
import {
  ProtestManager,
  type ProtestTicketRow,
} from "@/components/protest-manager";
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
import { TICKET_MODULE_SLUG } from "@/modules/ticketing";

export const dynamic = "force-dynamic";

export default async function EventProtestsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/protests`);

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
      isProtestEnabled: true,
      protestDeadlineAt: true,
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
            <MessageSquareWarning className="size-6 text-[#2B468B]" />
            Kotak Protes Digital
          </h1>
          <p className="text-sm text-muted-foreground">
            Terima dan tanggapi pengajuan protes resmi dari peserta langsung
            melalui link rekap pribadi tanpa antrean di meja panitia.
          </p>
        </div>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Modul Tiket Suporter &amp; Kotak Protes Belum Aktif</CardTitle>
            <CardDescription>
              Aktifkan add-on{" "}
              <strong>Tiket Suporter, QR Gate &amp; Kotak Protes</strong> untuk
              membuka kotak protes digital dengan batas waktu otomatis dan
              tanggapan resmi panitia.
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

  const protests = await prisma.protestTicket.findMany({
    where: { eventId: event.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      category: true,
      message: true,
      evidenceUrl: true,
      status: true,
      officialResponse: true,
      resolvedAt: true,
      createdAt: true,
      participant: {
        select: {
          id: true,
          code: true,
          name: true,
          category: { select: { name: true } },
        },
      },
    },
  });

  const mappedProtests: ProtestTicketRow[] = protests.map((p) => ({
    id: p.id,
    category: p.category,
    message: p.message,
    evidenceUrl: p.evidenceUrl,
    status: p.status,
    officialResponse: p.officialResponse,
    resolvedAt: p.resolvedAt ? p.resolvedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    participant: {
      id: p.participant.id,
      code: p.participant.code,
      name: p.participant.name,
      categoryName: p.participant.category.name,
    },
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[#2B2F36]">
          <MessageSquareWarning className="size-6 text-[#2B468B]" />
          Kotak Protes Digital
        </h1>
        <p className="text-sm text-muted-foreground">
          Kelola pengajuan protes resmi dari peserta, periksa bukti lampiran,
          dan berikan keputusan serta tanggapan resmi panitia.
        </p>
      </div>

      <ProtestManager
        eventId={event.id}
        initialSettings={{
          isProtestEnabled: event.isProtestEnabled,
          protestDeadlineAt: event.protestDeadlineAt
            ? event.protestDeadlineAt.toISOString()
            : null,
        }}
        initialProtests={mappedProtests}
      />
    </div>
  );
}
