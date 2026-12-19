import { notFound } from "next/navigation";
import { JudgeManager } from "@/components/judge-manager";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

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
      categories: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true },
      },
      judges: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!event) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Master Juri
        </h1>
        <p className="text-sm text-muted-foreground">
          Daftarkan nama juri resmi beserta izin jenjang yang boleh mereka
          nilai.
        </p>
      </div>

      <JudgeManager
        eventId={event.id}
        categories={event.categories}
        judges={event.judges.map((j) => ({
          id: j.id,
          name: j.name,
          categoryIds: j.categoryIds,
        }))}
      />
    </div>
  );
}
