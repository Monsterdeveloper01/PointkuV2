import Link from "next/link";
import { notFound } from "next/navigation";
import { PenaltyManager } from "@/components/penalty-manager";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function EventPenaltiesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/penalties`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { id: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, format: true },
      },
      participants: {
        orderBy: [{ category: { name: "asc" } }, { code: "asc" }],
        select: { id: true, categoryId: true, code: true, name: true },
      },
      penaltyRules: {
        orderBy: { createdAt: "asc" },
      },
      penaltyLogs: {
        orderBy: { createdAt: "desc" },
        include: {
          category: { select: { name: true } },
          participant: { select: { code: true, name: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const hasRubric = event.modules.length > 0;
  const rubricCategories = event.categories.filter(
    (c) => c.format !== "BRACKET"
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Pengurangan Nilai / Penalti
        </h1>
        <p className="text-sm text-muted-foreground">
          Kelola preset pelanggaran per jenjang dan catat pengurangan nilai
          secara transparan (terpisah dari rata-rata nilai juri).
        </p>
      </div>

      {!hasRubric ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center text-sm text-muted-foreground">
            <p>
              Fitur Pengurangan Nilai (Penalti) adalah bawaan modul{" "}
              <strong>Modul Inti Penjurian</strong>.
            </p>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/modules/add`}>
                Aktifkan Modul
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : rubricCategories.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center text-sm text-muted-foreground">
            <p>
              {event.categories.length === 0
                ? "Belum ada jenjang/divisi. Buat jenjang terlebih dahulu."
                : "Semua jenjang memakai format Bracket (Sistem Gugur) sehingga tidak memakai pengurangan nilai rubrik."}
            </p>
            <Button asChild size="sm" variant="outline">
              <Link href={`/events/${event.id}/categories`}>
                Atur Jenjang / Format
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <PenaltyManager
          eventId={event.id}
          categories={rubricCategories}
          participants={event.participants}
          rules={event.penaltyRules.map((r) => ({
            id: r.id,
            categoryId: r.categoryId,
            name: r.name,
            pointsPerUnit: r.pointsPerUnit,
            unitLabel: r.unitLabel,
          }))}
          logs={event.penaltyLogs.map((l) => ({
            id: l.id,
            categoryId: l.categoryId,
            categoryName: l.category.name,
            participantId: l.participantId,
            participantCode: l.participant.code,
            participantName: l.participant.name,
            label: l.label,
            pointsPerUnit: l.pointsPerUnit,
            qty: l.qty,
            totalDeduction: l.totalDeduction,
            note: l.note,
            recordedBy: l.recordedBy,
            createdAt: l.createdAt.toISOString(),
          }))}
        />
      )}
    </div>
  );
}
