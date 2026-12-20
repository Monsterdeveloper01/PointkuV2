import { AdminLoginForm } from "@/components/admin-login-form";
import { AdminPaymentsPanel } from "@/components/admin-payments-panel";
import {
  isAdminAuthenticated,
  isAdminPasswordConfigured,
} from "@/core/admin/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HiddenAdminPage() {
  const configured = isAdminPasswordConfigured();
  const authed = await isAdminAuthenticated();

  if (!configured || !authed) {
    return <AdminLoginForm configured={configured} />;
  }

  const events = await prisma.event.findMany({
    orderBy: [{ paymentUploadedAt: "desc" }, { createdAt: "desc" }],
    include: {
      user: { select: { name: true, email: true } },
      modules: { include: { module: { select: { name: true } } } },
    },
  });

  return (
    <AdminPaymentsPanel
      events={events.map((ev) => ({
        id: ev.id,
        title: ev.title,
        ownerName: ev.user?.name ?? "User",
        ownerEmail: ev.user?.email ?? "—",
        totalPrice: ev.totalPrice,
        status: ev.status,
        paymentStatus: ev.paymentStatus,
        paymentSenderName: ev.paymentSenderName,
        paymentUploadedAt: ev.paymentUploadedAt?.toISOString() ?? null,
        paymentReviewedAt: ev.paymentReviewedAt?.toISOString() ?? null,
        paymentRejectReason: ev.paymentRejectReason,
        hasProof: Boolean(ev.paymentProofPath),
        moduleNames: ev.modules.map((m) => m.module.name),
        createdAt: ev.createdAt.toISOString(),
      }))}
    />
  );
}
