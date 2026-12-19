import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { LeaderboardVisibilityControl } from "@/components/leaderboard-visibility-control";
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
import { parseLeaderboardVisibility } from "@/modules/leaderboard/visibility";

export const dynamic = "force-dynamic";

export default async function EventLeaderboardSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/events/${id}/leaderboard-settings`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "leaderboard" } },
        take: 1,
        select: { config: true },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const leaderboardModule = event.modules[0];
  const visibility = leaderboardModule
    ? parseLeaderboardVisibility(leaderboardModule.config)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
            Pengaturan Live Leaderboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Kontrol kapan papan peringkat dibuka atau disembunyikan untuk
            penonton dan peserta.
          </p>
        </div>

        {leaderboardModule ? (
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link
              href={`/events/${event.id}/leaderboard`}
              target="_blank"
              rel="noreferrer"
            >
              Pratinjau Leaderboard
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        ) : null}
      </div>

      {!leaderboardModule || !visibility ? (
        <Card>
          <CardHeader>
            <CardTitle>Modul Live Leaderboard tidak aktif</CardTitle>
            <CardDescription>
              Event ini tidak mengaktifkan modul Live Leaderboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm">
              <Link href={`/events/${event.id}`}>Kembali ke Ringkasan</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <LeaderboardVisibilityControl
          eventId={event.id}
          initialIsPublic={visibility.isPublic}
          initialPublishAt={visibility.publishAt}
        />
      )}
    </div>
  );
}
