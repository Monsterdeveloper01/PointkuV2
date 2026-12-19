import { notFound } from "next/navigation";
import { CategoryManager } from "@/components/category-manager";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import {
  countCategoryItems,
  parseEventRubricConfig,
} from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function EventCategoriesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/categories`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const rubricModule = event.modules[0];
  const rubricConfig = rubricModule
    ? parseEventRubricConfig(rubricModule.config)
    : null;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Jenjang / Divisi
        </h1>
        <p className="text-sm text-muted-foreground">
          Atur kategori perlombaan agar peserta, rubrik, dan leaderboard tetap
          terpisah rapi.
        </p>
      </div>

      <CategoryManager
        eventId={event.id}
        rubricEnabled={Boolean(rubricModule)}
        categories={event.categories.map((c) => ({
          id: c.id,
          name: c.name,
          participantCount: c._count.participants,
          rubricItemCount: rubricConfig
            ? countCategoryItems(
                rubricConfig.byCategory[c.id] ?? {
                  weightMode: "MULTIPLIER",
                  sections: [],
                }
              )
            : 0,
        }))}
      />
    </div>
  );
}
