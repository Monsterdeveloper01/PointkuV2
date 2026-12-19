import Link from "next/link";
import { notFound } from "next/navigation";
import { AwardManager } from "@/components/award-manager";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Trophy } from "lucide-react";
import { requireUser } from "@/core/auth/session";
import { prisma } from "@/lib/prisma";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import {
  computeAwardsForCategory,
  normalizeAwardSourceType,
  parseCriteriaIds,
} from "@/modules/leaderboard/awards";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

export const dynamic = "force-dynamic";

export default async function EventAwardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const { id } = await params;
  const { categoryId: requestedCategoryId } = await searchParams;
  const user = await requireUser(`/events/${id}/awards`);

  const event = await prisma.event.findFirst({
    where: {
      id,
      OR: [{ userId: user.id }, { userId: null }],
    },
    include: {
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        include: {
          _count: { select: { awardRules: true } },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const activeCategory =
    event.categories.find((c) => c.id === requestedCategoryId) ??
    event.categories[0] ??
    null;

  const [awardRules, participants, scores, penaltyLogs, matches] = activeCategory
    ? await Promise.all([
        prisma.awardRule.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.participant.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ code: "asc" }, { createdAt: "asc" }],
          select: { id: true, name: true, code: true },
        }),
        prisma.score.findMany({
          where: {
            eventId: event.id,
            moduleSlug: "rubric",
            participant: { categoryId: activeCategory.id },
          },
          select: {
            participantId: true,
            judgeName: true,
            scoreData: true,
            totalScore: true,
            createdAt: true,
          },
        }),
        prisma.penaltyLog.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            participantId: true,
            label: true,
            pointsPerUnit: true,
            qty: true,
            totalDeduction: true,
            note: true,
            recordedBy: true,
            createdAt: true,
          },
        }),
        prisma.match.findMany({
          where: { eventId: event.id, categoryId: activeCategory.id },
          orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
          select: {
            round: true,
            participantAId: true,
            participantBId: true,
            winnerId: true,
            status: true,
          },
        }),
      ])
    : [[], [], [], [], []];

  const bracketPlacements = deriveBracketPlacements(matches, participants);

  const rubricConfig = activeCategory
    ? getCategoryRubricConfig(event.modules[0]?.config, activeCategory.id)
    : null;

  const computedAwards = activeCategory
    ? computeAwardsForCategory({
        rules: awardRules,
        participants,
        scores,
        penaltyLogs,
        rubricConfig,
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[#2B2F36]">
          Pengaturan Juara &amp; Peringkat
        </h1>
        <p className="text-sm text-muted-foreground">
          Rakit kategori juara bebas per jenjang (Juara Umum, Utama, Harapan,
          atau Kriteria Khusus seperti Kostum/Variasi Formasi) — bawaan Core
          tanpa biaya tambahan.
        </p>
      </div>

      {!activeCategory ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center text-sm text-muted-foreground">
            <p>Belum ada Jenjang / Divisi pada event ini.</p>
            <Button asChild size="sm">
              <Link href={`/events/${event.id}/categories`}>
                Tambah Jenjang Sekarang
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : activeCategory.format === "BRACKET" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Pilih Jenjang / Divisi</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {event.categories.map((c) => (
                <Button
                  key={c.id}
                  asChild
                  size="sm"
                  variant={c.id === activeCategory.id ? "default" : "outline"}
                >
                  <Link href={`/events/${event.id}/awards?categoryId=${c.id}`}>
                    {c.name}
                  </Link>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card className="border-amber-200 bg-amber-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="size-4 text-amber-600" />
                Juara Otomatis dari Bagan &amp; Bracket — {activeCategory.name}
              </CardTitle>
              <CardDescription>
                Jenjang ini memakai format <strong>Bracket (Sistem Gugur)</strong>{" "}
                — Anda tidak perlu membuat aturan juara rubrik. Pemenang
                ditetapkan otomatis dari hasil laga di menu{" "}
                <Link
                  href={`/events/${event.id}/bracket?categoryId=${activeCategory.id}`}
                  className="font-semibold text-[#2B468B] underline"
                >
                  Bagan &amp; Bracket
                </Link>
                .
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-amber-200 bg-white p-3">
                <p className="text-[11px] font-semibold uppercase text-amber-800">
                  Juara 1
                </p>
                <p className="mt-1 font-bold text-[#2B2F36]">
                  {bracketPlacements.champion
                    ? `${bracketPlacements.champion.code} — ${bracketPlacements.champion.name}`
                    : "Menunggu hasil Final"}
                </p>
              </div>
              <div className="rounded-lg border bg-white p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">
                  Juara 2
                </p>
                <p className="mt-1 font-bold text-[#2B2F36]">
                  {bracketPlacements.runnerUp
                    ? `${bracketPlacements.runnerUp.code} — ${bracketPlacements.runnerUp.name}`
                    : "Menunggu hasil Final"}
                </p>
              </div>
              <div className="rounded-lg border bg-white p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-600">
                  Juara 3 Bersama
                </p>
                <p className="mt-1 text-sm font-semibold text-[#2B2F36]">
                  {bracketPlacements.semifinalists.length > 0
                    ? bracketPlacements.semifinalists
                        .map((s) => `${s.code} — ${s.name}`)
                        .join(", ")
                    : "Menunggu hasil Semifinal"}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <AwardManager
            eventId={event.id}
            categories={event.categories.map((c) => ({
              id: c.id,
              name: c.name,
              ruleCount: c._count.awardRules,
            }))}
            activeCategoryId={activeCategory.id}
            activeCategoryName={activeCategory.name}
            sections={(rubricConfig?.sections ?? []).map((s) => ({
              id: s.id,
              title: s.title,
            }))}
            rules={awardRules.map((r) => ({
              id: r.id,
              name: r.name,
              sourceType: normalizeAwardSourceType(r.sourceType),
              criteriaIds: parseCriteriaIds(r.criteriaIds),
              rankStart: r.rankStart,
              rankEnd: r.rankEnd,
              sortOrder: r.sortOrder,
            }))}
            computedAwards={computedAwards}
          />
        </div>
      )}
    </div>
  );
}
