import { ModuleCatalogGrid } from "@/components/modules/module-catalog-grid";
import {
  normalizeModuleFeatures,
  type CatalogModule,
} from "@/components/modules/module-icon";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function OnboardingModulesPage() {
  const user = await requireUser("/onboarding/modules");

  const dbModules = await prisma.module.findMany({
    where: { isActive: true },
    orderBy: [{ comingSoon: "asc" }, { price: "desc" }],
  });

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
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA]">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
        <header className="space-y-2.5 text-center sm:text-left">
          <Badge
            variant="outline"
            className="border-primary/25 bg-white text-primary"
          >
            Halo, {user.name}
          </Badge>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Pilih Modul Event Anda
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Klik kartu untuk memilih atau membatalkan modul. Tekan{" "}
            <strong className="text-[#2B468B]">Selengkapnya</strong> pada tiap
            kartu untuk melihat fitur lengkap dan contoh penggunaannya.
          </p>
        </header>

        <ModuleCatalogGrid modules={modules} mode="picker" />
      </div>
    </main>
  );
}
