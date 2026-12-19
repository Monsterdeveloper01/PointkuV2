import { notFound } from "next/navigation";
import { ParticipantManager } from "@/components/participant-manager";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EventParticipantsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/participants`);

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
      participants: {
        orderBy: [{ category: { name: "asc" } }, { code: "asc" }],
        include: {
          category: { select: { id: true, name: true } },
          _count: { select: { scores: true } },
        },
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
          Peserta Lomba
        </h1>
        <p className="text-sm text-muted-foreground">
          Tambah, filter per jenjang, atau hapus daftar peserta / tim yang
          mengikuti event ini.
        </p>
      </div>

      <ParticipantManager
        eventId={event.id}
        categories={event.categories}
        participants={event.participants.map((p) => ({
          id: p.id,
          name: p.name,
          code: p.code,
          categoryId: p.category.id,
          categoryName: p.category.name,
          scoreCount: p._count.scores,
        }))}
      />
    </div>
  );
}
