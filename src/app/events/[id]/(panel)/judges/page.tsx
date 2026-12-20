import { notFound } from "next/navigation";
import {
  JudgeManager,
  type SimpleSectionOption,
} from "@/components/judge-manager";
import { requireUser } from "@/core/auth/session";
import { parseCriteriaAssignments } from "@/core/judge-auth";
import { prisma } from "@/lib/prisma";
import { parseEventRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function EventJudgesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/judges`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: { in: ["rubric", "bracket"] } } },
        include: { module: { select: { slug: true } } },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, format: true },
      },
      judges: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const rubricModule = event.modules.find((m) => m.module.slug === "rubric");
  const hasBracketModule = event.modules.some(
    (m) => m.module.slug === "bracket"
  );
  const rubricConfig = rubricModule
    ? parseEventRubricConfig(rubricModule.config)
    : null;

  const rubricCategoryIds = new Set(
    event.categories.filter((c) => c.format !== "BRACKET").map((c) => c.id)
  );
  const rubricSectionsByCategory: Record<string, SimpleSectionOption[]> = {};
  if (rubricConfig) {
    for (const [catId, cfg] of Object.entries(rubricConfig.byCategory)) {
      if (!rubricCategoryIds.has(catId)) continue;
      rubricSectionsByCategory[catId] = cfg.sections.map((s) => ({
        id: s.id,
        title: s.title,
      }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Master Juri
        </h1>
        <p className="text-sm text-muted-foreground">
          Daftarkan nama juri resmi beserta izin jenjang dan kriteria utama yang
          boleh mereka nilai.
        </p>
      </div>

      <JudgeManager
        eventId={event.id}
        hasBracketModule={hasBracketModule}
        categories={event.categories}
        rubricSectionsByCategory={rubricSectionsByCategory}
        judges={event.judges.map((j) => ({
          id: j.id,
          name: j.name,
          categoryIds: j.categoryIds,
          canManagePenalty: j.canManagePenalty,
          canManageBracket: j.canManageBracket,
          canManageTimer: j.canManageTimer,
          canScanTickets: j.canScanTickets,
          criteriaAssignments: parseCriteriaAssignments(j.criteriaAssignments),
        }))}
      />
    </div>
  );
}
