import Link from "next/link";
import { notFound } from "next/navigation";
import { Settings2, Timer } from "lucide-react";
import { LiveTimerPanitiaClient } from "@/components/live-timer-panitia-client";
import { TimerConfigManager } from "@/components/timer-config-manager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/core/auth/session";
import { compareParticipantCode } from "@/core/participants";
import { prisma } from "@/lib/prisma";
import { normalizeTimerConfig } from "@/modules/rubric/timer";

export const dynamic = "force-dynamic";

export default async function EventTimerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string; tab?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId, tab } = await searchParams;
  const activeTab = tab === "live" ? "live" : "config";
  const user = await requireUser(`/events/${id}/timer`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    select: {
      id: true,
      title: true,
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { id: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          format: true,
          _count: { select: { participants: true } },
        },
      },
    },
  });

  if (!event) notFound();

  const hasRubric = event.modules.length > 0;
  const rubricCategories = event.categories.filter((c) => c.format !== "BRACKET");
  const activeCategory =
    rubricCategories.find((c) => c.id === requestedCategoryId) ??
    rubricCategories[0] ??
    null;

  const [dbConfig, participants, timerLogs] = activeCategory
    ? await Promise.all([
        prisma.timerConfig.findUnique({
          where: {
            eventId_categoryId: {
              eventId: event.id,
              categoryId: activeCategory.id,
            },
          },
        }),
        prisma.participant.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          select: { id: true, code: true, name: true },
        }),
        prisma.timerLog.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: { updatedAt: "desc" },
          take: 25,
          include: { participant: { select: { code: true } } },
        }),
      ])
    : [null, [], []];

  const sortedParticipants = [...participants].sort((a, b) =>
    compareParticipantCode(a.code, b.code)
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Timer className="size-5 text-[#2B468B]" />
          <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
            Timer Lapangan &amp; Penalti Otomatis
          </h1>
          <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-50 text-emerald-700"
          >
            Termasuk Modul Inti
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Atur batas waktu &amp; aturan segmen per jenjang, jalankan stopwatch
          timekeeper, dan kirim denda keterlambatan otomatis ke log penalti.
        </p>
      </div>

      {!hasRubric ? (
        <Card>
          <CardHeader>
            <CardTitle>Modul Inti Penjurian Tidak Aktif</CardTitle>
            <CardDescription>
              Fitur Timer Lapangan hanya tersedia pada event dengan Modul Inti
              Penjurian aktif.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : !activeCategory ? (
        <Card>
          <CardHeader>
            <CardTitle>Belum Ada Jenjang Rubrikasi</CardTitle>
            <CardDescription>
              Tambahkan jenjang dengan format Rubrikasi terlebih dahulu.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Kelola Jenjang
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Category Pills */}
          <div className="flex flex-wrap gap-2">
            {rubricCategories.map((cat) => {
              const active = cat.id === activeCategory.id;
              return (
                <Button
                  key={cat.id}
                  asChild
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className={
                    active
                      ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                      : "gap-1.5 bg-white"
                  }
                >
                  <Link
                    href={`/events/${event.id}/timer?categoryId=${encodeURIComponent(cat.id)}&tab=${activeTab}`}
                  >
                    {cat.name}
                    <Badge
                      variant={active ? "secondary" : "outline"}
                      className="text-[10px] tabular-nums"
                    >
                      {cat._count.participants}
                    </Badge>
                  </Link>
                </Button>
              );
            })}
          </div>

          {/* Tab Switcher */}
          <div className="inline-flex rounded-lg border bg-white p-1 shadow-xs">
            <Button
              asChild
              size="sm"
              variant={activeTab === "config" ? "default" : "ghost"}
              className={
                activeTab === "config"
                  ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  : "gap-1.5 text-muted-foreground"
              }
            >
              <Link
                href={`/events/${event.id}/timer?categoryId=${encodeURIComponent(activeCategory.id)}&tab=config`}
              >
                <Settings2 className="size-4" />
                Aturan Waktu
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant={activeTab === "live" ? "default" : "ghost"}
              className={
                activeTab === "live"
                  ? "gap-1.5 bg-[#2B468B] text-white hover:bg-[#233A73]"
                  : "gap-1.5 text-muted-foreground"
              }
            >
              <Link
                href={`/events/${event.id}/timer?categoryId=${encodeURIComponent(activeCategory.id)}&tab=live`}
              >
                <Timer className="size-4" />
                Live Timer
              </Link>
            </Button>
          </div>

          {activeTab === "config" ? (
            <TimerConfigManager
              key={activeCategory.id}
              eventId={event.id}
              categoryName={activeCategory.name}
              initialConfig={normalizeTimerConfig(activeCategory.id, dbConfig)}
            />
          ) : (
            <LiveTimerPanitiaClient
              eventId={event.id}
              categoryName={activeCategory.name}
              config={normalizeTimerConfig(activeCategory.id, dbConfig)}
              participants={sortedParticipants}
              recentLogs={timerLogs.map((l) => ({
                id: l.id,
                participantCode: l.participant.code,
                totalActiveSeconds: l.totalActiveSeconds,
                overtimeSeconds: l.overtimeSeconds,
                calculatedPenalty: l.calculatedPenalty,
                recordedBy: l.recordedBy,
              }))}
            />
          )}
        </>
      )}
    </div>
  );
}
