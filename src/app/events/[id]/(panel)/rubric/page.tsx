import Link from "next/link";
import { notFound } from "next/navigation";
import { RubricEditor } from "@/components/rubric-editor";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import {
  countCategoryItems,
  parseEventRubricConfig,
} from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function EventRubricPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const user = await requireUser(`/events/${id}/rubric`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      categories: {
        orderBy: { createdAt: "asc" },
      },
      modules: {
        where: { module: { slug: "rubric" } },
        include: { module: true },
        take: 1,
      },
    },
  });

  if (!event) {
    notFound();
  }

  const rubricEventModule = event.modules[0];
  const eventConfig = rubricEventModule
    ? parseEventRubricConfig(rubricEventModule.config)
    : null;

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Rubrik &amp; Bobot per Jenjang
        </h1>
        <p className="text-sm text-muted-foreground">
          Atur Kriteria Utama dan Sub-Kriteria penilaian dengan mode Pengali
          atau Bobot Persen.
        </p>
      </div>

      {!rubricEventModule ? (
        <Card>
          <CardHeader>
            <CardTitle>Modul Rubrik &amp; Bobot tidak aktif</CardTitle>
            <CardDescription>
              Event ini tidak mengaktifkan modul penilaian Rubrik &amp; Bobot.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${event.id}`}>Kembali ke Ringkasan</Link>
            </Button>
          </CardContent>
        </Card>
      ) : !activeCategory || !eventConfig ? (
        <Card>
          <CardHeader>
            <CardTitle>Belum ada Jenjang / Divisi</CardTitle>
            <CardDescription>
              Tambahkan minimal 1 Jenjang (misal: SD, SMP, SMA/SMK, Umum)
              sebelum mengatur rubrik penilaian.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Tambah Jenjang Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <RubricEditor
          key={activeCategory.id}
          eventId={event.id}
          activeCategoryId={activeCategory.id}
          categories={event.categories.map((cat) => ({
            id: cat.id,
            name: cat.name,
            itemCount: countCategoryItems(
              eventConfig.byCategory[cat.id] ?? {
                weightMode: "MULTIPLIER",
                sections: [],
              }
            ),
          }))}
          allConfigs={eventConfig.byCategory}
        />
      )}
    </div>
  );
}
