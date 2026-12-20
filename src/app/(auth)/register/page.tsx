import { redirect } from "next/navigation";
import { RegisterWizard } from "@/components/auth/register-wizard";
import {
  normalizeModuleFeatures,
  type CatalogModule,
} from "@/components/modules/module-icon";
import { isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user && !isDemoUserEmail(user.email)) {
    redirect("/dashboard");
  }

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
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <RegisterWizard modules={modules} />
      </div>
    </main>
  );
}
