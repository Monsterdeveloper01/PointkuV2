import { notFound } from "next/navigation";
import { PaymentUploadPanel } from "@/components/payment-upload-panel";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EventPaymentPage({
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

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Pembayaran &amp; Aktivasi Event
        </h1>
        <p className="text-sm text-muted-foreground">
          Transfer ke rekening resmi PointKu dan upload bukti pembayaran. Event
          akan aktif otomatis setelah diverifikasi oleh admin.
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
    </div>
  );
}
