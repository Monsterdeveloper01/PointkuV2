import { notFound } from "next/navigation";
import { AddModulesFlow } from "@/components/add-modules-flow";
import {
  normalizeModuleFeatures,
  type CatalogModule,
} from "@/components/modules/module-icon";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AddEventModulesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/modules/add`);

  const [event, dbModules] = await Promise.all([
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
          Aktifkan modul tambahan kapan saja tanpa mengganggu data nilai,
          peserta, atau Kode PIN Juri yang sedang berjalan.
        </p>
      </div>

      <AddModulesFlow
        eventId={event.id}
        eventTitle={event.title}
        modules={modules}
        activeModuleIds={event.modules.map((m) => m.moduleId)}
      />
    </div>
  );
}
