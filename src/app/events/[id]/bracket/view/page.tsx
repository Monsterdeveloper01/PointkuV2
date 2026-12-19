import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, GitFork } from "lucide-react";
import { BroadcastBracketView } from "@/components/broadcast-bracket-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function PublicBracketViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { participants: true } },
        },
      },
      modules: {
        where: { module: { slug: "bracket" } },
        take: 1,
      },
    },
  });

  if (!event) {
    notFound();
  }

  const bracketEnabled = event.modules.length > 0;
  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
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
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="space-y-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="projector-hide -ml-2 gap-1.5"
        >
          <Link href="/leaderboard">
            <ArrowLeft className="size-4" />
            Pilih Lomba Lain
          </Link>
        </Button>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <GitFork className="size-6 text-[#2B468B]" />
              <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36] sm:text-3xl">
                Bagan Turnamen
              </h1>
            </div>
            <p className="text-sm text-muted-foreground">{event.title}</p>
          </div>
        </div>
      </div>

      {!bracketEnabled || !activeCategory ? (
        <Card>
          <CardHeader>
            <CardTitle>Bagan belum tersedia</CardTitle>
            <CardDescription>
              Event ini belum mengaktifkan atau mengisi bagan turnamen.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <Card className="projector-surface bg-white">
            <CardContent className="flex flex-wrap gap-2 py-4">
              {event.categories.map((cat) => {
                const isActive = cat.id === activeCategory.id;
                return (
                  <Button
                    key={cat.id}
                    asChild
                    size="sm"
                    variant={isActive ? "default" : "outline"}
                    className="gap-1.5"
                  >
                    <Link
                      href={`/events/${event.id}/bracket/view?categoryId=${cat.id}`}
                    >
                      {cat.name}
                      <Badge
                        variant={isActive ? "secondary" : "outline"}
                        className="text-[10px]"
                      >
                        {cat._count.participants}
                      </Badge>
                    </Link>
                  </Button>
                );
              })}
            </CardContent>
          </Card>

          <Card className="projector-surface bg-white">
            <CardHeader>
              <CardTitle>Bagan — {activeCategory.name}</CardTitle>
              <CardDescription>
                Geser ke samping di HP untuk melihat seluruh ronde hingga Final.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BroadcastBracketView
                eventTitle={event.title}
                categoryName={activeCategory.name}
                categories={event.categories.map((cat) => ({
                  id: cat.id,
                  name: cat.name,
                  href: `/events/${event.id}/bracket/view?categoryId=${cat.id}`,
                }))}
                activeCategoryId={activeCategory.id}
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
                participants={participants}
              />
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}
