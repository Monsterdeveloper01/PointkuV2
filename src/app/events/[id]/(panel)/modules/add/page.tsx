import { notFound } from "next/navigation";
import { AddModulesFlow } from "@/components/add-modules-flow";
import {
  normalizeModuleFeatures,
  type CatalogModule,
} from "@/components/modules/module-icon";
import { requireUser } from "@/core/auth/session";
import { PAYMENT_BANK_INFO } from "@/core/payments/config";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AddEventModulesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/modules/add`);

  const [event, dbModules, addonOrders] = await Promise.all([
    prisma.event.findFirst({
      where: {
        id,
        OR: [{ userId: user.id }, { userId: null }],
      },
      select: {
        id: true,
        title: true,
        modules: { select: { moduleId: true } },
      },
    }),
    prisma.module.findMany({
      where: { isActive: true },
      orderBy: [{ comingSoon: "asc" }, { price: "asc" }],
    }),
    prisma.moduleAddonOrder.findMany({
      where: { eventId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        moduleIds: true,
        moduleNames: true,
        totalPrice: true,
        paymentStatus: true,
        senderName: true,
        rejectReason: true,
        uploadedAt: true,
      },
    }),
  ]);

  if (!event) {
    notFound();
  }

  const modules: CatalogModule[] = dbModules.map((m) => ({
    id: m.id,
    slug: m.slug,
    name: m.name,
    summary: m.summary,
    description: m.description,
    features: normalizeModuleFeatures(m.features),
    icon: m.icon,
    color: m.color,
    useCase: m.useCase,
    price: m.price,
    comingSoon: m.comingSoon,
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Tambah Modul (Add-on)
        </h1>
        <p className="text-sm text-muted-foreground">
          Transfer &amp; upload bukti pembayaran untuk mengaktifkan modul
          tambahan. Data nilai, peserta, dan Kode PIN Juri yang sedang berjalan
          tetap aman.
        </p>
      </div>

      <AddModulesFlow
        eventId={event.id}
        eventTitle={event.title}
        modules={modules}
        activeModuleIds={event.modules.map((m) => m.moduleId)}
        bankInfo={PAYMENT_BANK_INFO}
        addonOrders={addonOrders.map((o) => ({
          id: o.id,
          moduleIds: o.moduleIds,
          moduleNames: o.moduleNames,
          totalPrice: o.totalPrice,
          paymentStatus: o.paymentStatus,
          senderName: o.senderName,
          rejectReason: o.rejectReason,
          uploadedAt: o.uploadedAt.toISOString(),
        }))}
      />
    </div>
  );
}
