import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ReceiptText } from "lucide-react";
import { PaymentUploadPanel } from "@/components/payment-upload-panel";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/core/auth/session";
import { isEventPaymentUnlocked } from "@/core/payments/guard";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function StandaloneEventPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/payment`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      title: true,
      status: true,
      totalPrice: true,
      paymentStatus: true,
      paymentProofPath: true,
      paymentSenderName: true,
      paymentUploadedAt: true,
      paymentRejectReason: true,
    },
  });

  if (!event) {
    notFound();
  }

  const unlocked = isEventPaymentUnlocked(event);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Standalone clean header (separate from Event Dashboard sidebar) */}
      <header className="sticky top-0 z-30 border-b bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-bold tracking-tight text-[#2B2F36]"
            >
              <Image
                src="/brand/icon-favicon.png"
                alt="PointKu"
                width={28}
                height={28}
                className="size-7 rounded-md object-contain"
              />
              <span>
                Point<span className="text-[#2B468B]">Ku</span>
              </span>
            </Link>
            <span className="h-4 w-px bg-border" />
            <span className="text-xs font-semibold text-muted-foreground">
              Pembayaran Event
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="gap-1.5">
              <Link href="/dashboard">
                <ArrowLeft className="size-4" />
                Dashboard
              </Link>
            </Button>
            {unlocked ? (
              <>
                <Button asChild variant="outline" size="sm" className="gap-1.5">
                  <Link href={`/events/${event.id}/receipt`}>
                    <ReceiptText className="size-4 text-[#2B468B]" />
                    Kuitansi (PDF)
                  </Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="bg-[#2B468B] text-white hover:bg-[#233A73]"
                >
                  <Link href={`/events/${event.id}`}>Buka Panel Event</Link>
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
            Pembayaran &amp; Aktivasi Event
          </h1>
          <p className="text-sm text-muted-foreground">
            Event tetap terkunci sampai bukti pembayaran Anda diverifikasi dan
            disetujui oleh admin PointKu.
          </p>
        </div>

        <PaymentUploadPanel
          eventId={event.id}
          eventTitle={event.title}
          eventStatus={event.status}
          totalPrice={event.totalPrice}
          paymentStatus={event.paymentStatus}
          paymentSenderName={event.paymentSenderName}
          paymentUploadedAt={event.paymentUploadedAt?.toISOString() ?? null}
          paymentRejectReason={event.paymentRejectReason}
          hasProof={Boolean(event.paymentProofPath)}
        />
      </main>
    </div>
  );
}
