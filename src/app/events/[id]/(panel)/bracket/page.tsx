import Link from "next/link";
import { notFound } from "next/navigation";
import { BracketManager } from "@/components/bracket-manager";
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

export const dynamic = "force-dynamic";

export default async function EventBracketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const user = await requireUser(`/events/${id}/bracket`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "bracket" } },
        take: 1,
      },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true, matches: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const bracketEnabled = event.modules.length > 0;
  const bracketCategories = event.categories.filter(
    (c) => c.format === "BRACKET"
  );
  const activeCategory =
    bracketCategories.find((c) => c.id === requestedCategoryId) ??
    bracketCategories[0] ??
    null;

  const [participants, matches] =
    bracketEnabled && activeCategory
      ? await Promise.all([
          prisma.participant.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ code: "asc" }, { createdAt: "asc" }],
            select: { id: true, name: true, code: true },
          }),
          prisma.match.findMany({
            where: { eventId: event.id, categoryId: activeCategory.id },
            orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
          }),
        ])
      : [[], []];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Bagan &amp; Bracket Turnamen
        </h1>
        <p className="text-sm text-muted-foreground">
          Generate sistem gugur otomatis per jenjang dan pantau hasil
          pertandingan langsung dari wasit.
        </p>
      </div>

      {!bracketEnabled ? (
        <Card>
          <CardHeader>
            <CardTitle>Modul Bagan &amp; Bracket tidak aktif</CardTitle>
            <CardDescription>
              Event ini tidak mengaktifkan modul Bagan &amp; Bracket Turnamen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${event.id}`}>Kembali ke Ringkasan</Link>
            </Button>
          </CardContent>
        </Card>
      ) : !activeCategory ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {event.categories.length === 0
                ? "Belum ada Jenjang / Divisi"
                : "Belum ada jenjang berformat Bracket"}
            </CardTitle>
            <CardDescription>
              {event.categories.length === 0
                ? "Tambahkan jenjang terlebih dahulu sebelum membuat bagan turnamen."
                : "Ubah kolom Format Lomba jenjang (misal: SD) menjadi 'Bracket (Sistem Gugur)' di menu Jenjang / Divisi."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Atur Jenjang / Format
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <BracketManager
          key={activeCategory.id}
          eventId={event.id}
          activeCategoryId={activeCategory.id}
          categories={bracketCategories.map((c) => ({
            id: c.id,
            name: c.name,
            participantCount: c._count.participants,
            matchCount: c._count.matches,
          }))}
          participants={participants}
          matches={matches.map((m) => ({
            id: m.id,
            round: m.round,
            matchOrder: m.matchOrder,
            participantAId: m.participantAId,
            participantBId: m.participantBId,
            scoreA: m.scoreA,
            scoreB: m.scoreB,
            winnerId: m.winnerId,
            nextMatchId: m.nextMatchId,
            nextSlot: m.nextSlot,
            status: m.status,
            updatedBy: m.updatedBy,
            updatedAt: m.updatedAt.toISOString(),
          }))}
        />
      )}
    </div>
  );
}
