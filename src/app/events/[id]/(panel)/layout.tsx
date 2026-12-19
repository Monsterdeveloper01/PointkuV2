import { notFound } from "next/navigation";
import { EventSidebarShell } from "@/components/event-sidebar-layout";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EventPanelLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      title: true,
      status: true,
      modules: {
        select: { module: { select: { slug: true } } },
      },
      _count: {
        select: {
          categories: true,
          participants: true,
          judges: true,
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const moduleSlugs = new Set(event.modules.map((m) => m.module.slug));

  return (
    <EventSidebarShell
      sidebar={{
        eventId: event.id,
        eventTitle: event.title,
        eventStatus: event.status,
        userName: user.name,
        organizationName: user.organizationName,
        counts: event._count,
        hasRubric: moduleSlugs.has("rubric"),
        hasLeaderboard: moduleSlugs.has("leaderboard"),
        hasBracket: moduleSlugs.has("bracket"),
      }}
    >
      {children}
    </EventSidebarShell>
  );
}
