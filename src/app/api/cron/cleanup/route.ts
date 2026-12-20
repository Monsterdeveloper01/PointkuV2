import { timingSafeEqual } from "node:crypto";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type {
  ArchivedEventCategorySummary,
  ArchivedEventSummary,
} from "@/core/events/retention";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import { applyPenaltyToScore } from "@/modules/rubric/penalty";
import { getCategoryRubricConfig } from "@/modules/rubric/validation";

const CERTIFICATES_DIR = path.resolve(process.cwd(), "storage", "certificates");

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (secret.length < 16) return false;

  const authHeader = request.headers.get("authorization") ?? "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = request.headers.get("x-cron-secret")?.trim() ?? "";
  const candidate = bearerToken || headerToken;
  if (!candidate) return false;

  const a = Buffer.from(secret);
  const b = Buffer.from(candidate);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function tryRemoveCertificateImage(backgroundUrl: string) {
  const base = path.basename(backgroundUrl);
  if (!/^[a-zA-Z0-9._-]+$/.test(base)) return;
  const fullPath = path.resolve(CERTIFICATES_DIR, base);
  if (!fullPath.startsWith(CERTIFICATES_DIR + path.sep)) return;
  try {
    await unlink(fullPath);
  } catch {
    // Ignore missing files
  }
}

export async function POST(request: Request) {
  if (process.env.ENABLE_AUTO_CLEANUP?.trim().toLowerCase() === "false") {
    return NextResponse.json(
      { ok: false, error: "Auto-cleanup sedang dinonaktifkan lewat ENV." },
      { status: 503 }
    );
  }

  if (!process.env.CRON_SECRET?.trim() || process.env.CRON_SECRET.trim().length < 16) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET minimal 16 karakter belum dikonfigurasi di .env." },
      { status: 503 }
    );
  }

  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const expiredEvents = await prisma.event.findMany({
    where: {
      dataPurgedAt: null,
      dataPurgeAt: { lte: now },
    },
    take: 25,
    select: {
      id: true,
      title: true,
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, format: true },
      },
      _count: { select: { participants: true, judges: true } },
    },
  });

  const purgedIds: string[] = [];

  for (const event of expiredEvents) {
    const [participants, scores, penaltyLogs, awardRules, matches, certTemplates] =
      await Promise.all([
        prisma.participant.findMany({
          where: { eventId: event.id },
          select: { id: true, categoryId: true, name: true, code: true },
        }),
        prisma.score.findMany({
          where: { eventId: event.id, moduleSlug: "rubric" },
          select: {
            participantId: true,
            judgeName: true,
            scoreData: true,
            totalScore: true,
            createdAt: true,
          },
        }),
        prisma.penaltyLog.findMany({
          where: { eventId: event.id },
          select: {
            id: true,
            categoryId: true,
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
        prisma.awardRule.findMany({
          where: { eventId: event.id },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        }),
        prisma.match.findMany({
          where: { eventId: event.id },
          orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
        }),
        prisma.certificateTemplate.findMany({
          where: { eventId: event.id },
          select: { backgroundUrl: true },
        }),
      ]);

    const rubricRawConfig = event.modules[0]?.config;
    const categorySummaries: ArchivedEventCategorySummary[] = event.categories.map(
      (cat) => {
        const catParticipants = participants.filter((p) => p.categoryId === cat.id);
        const catParticipantIds = new Set(catParticipants.map((p) => p.id));

        if (cat.format === "BRACKET") {
          const catMatches = matches.filter((m) => m.categoryId === cat.id);
          const placements = deriveBracketPlacements(catMatches, catParticipants);
          const winners: ArchivedEventCategorySummary["winners"] = [];
          if (placements.champion) {
            winners.push({
              title: "Juara 1",
              participantName: placements.champion.name,
              participantCode: placements.champion.code,
            });
          }
          if (placements.runnerUp) {
            winners.push({
              title: "Juara 2",
              participantName: placements.runnerUp.name,
              participantCode: placements.runnerUp.code,
            });
          }
          for (const s of placements.semifinalists) {
            winners.push({
              title: "Juara 3 Bersama",
              participantName: s.name,
              participantCode: s.code,
            });
          }
          return {
            name: cat.name,
            format: cat.format,
            participantCount: catParticipants.length,
            winners,
          };
        }

        const catScores = scores.filter((s) =>
          catParticipantIds.has(s.participantId)
        );
        const catPenalties = penaltyLogs.filter((l) => l.categoryId === cat.id);
        const catRules = awardRules.filter((r) => r.categoryId === cat.id);
        const rubricConfig = getCategoryRubricConfig(rubricRawConfig, cat.id);

        const winners: ArchivedEventCategorySummary["winners"] = [];
        if (catRules.length > 0) {
          const computed = computeAwardsForCategory({
            rules: catRules,
            participants: catParticipants,
            scores: catScores,
            penaltyLogs: catPenalties,
            rubricConfig,
          });
          for (const award of computed) {
            for (const w of award.winners) {
              winners.push({
                title: w.titleLabel,
                participantName: w.participantName,
                participantCode: w.participantCode,
                score: w.score,
              });
            }
          }
        } else {
          const agg = aggregateLeaderboardByCriteria(
            catParticipants,
            catScores,
            rubricConfig
          );
          const dedMap = new Map<string, number>();
          for (const l of catPenalties) {
            dedMap.set(l.participantId, (dedMap.get(l.participantId) ?? 0) + l.totalDeduction);
          }
          const top3 = agg
            .filter((r) => r.averageScore !== null)
            .map((r) => ({
              ...r,
              finalScore: applyPenaltyToScore(
                r.averageScore!,
                dedMap.get(r.participantId) ?? 0
              ),
            }))
            .sort((a, b) => b.finalScore - a.finalScore)
            .slice(0, 3);
          top3.forEach((r, idx) => {
            winners.push({
              title: `Juara ${idx + 1}`,
              participantName: r.participantName,
              participantCode: r.participantCode,
              score: r.finalScore,
            });
          });
        }

        return {
          name: cat.name,
          format: cat.format,
          participantCount: catParticipants.length,
          winners,
        };
      }
    );

    const archivedSummary: ArchivedEventSummary = {
      archivedAt: now.toISOString(),
      eventTitle: event.title,
      totalParticipants: event._count.participants,
      totalJudges: event._count.judges,
      categories: categorySummaries,
    };

    // Remove certificate background files from disk
    for (const tpl of certTemplates) {
      await tryRemoveCertificateImage(tpl.backgroundUrl);
    }

    await prisma.$transaction(async (tx) => {
      await tx.score.deleteMany({ where: { eventId: event.id } });
      await tx.penaltyLog.deleteMany({ where: { eventId: event.id } });
      await tx.match.deleteMany({ where: { eventId: event.id } });
      await tx.participant.deleteMany({ where: { eventId: event.id } });
      await tx.penaltyRule.deleteMany({ where: { eventId: event.id } });
      await tx.awardRule.deleteMany({ where: { eventId: event.id } });
      await tx.certificateTemplate.deleteMany({ where: { eventId: event.id } });
      await tx.judge.deleteMany({ where: { eventId: event.id } });
      await tx.category.deleteMany({ where: { eventId: event.id } });

      await tx.eventModule.updateMany({
        where: { eventId: event.id, module: { slug: "rubric" } },
        data: { config: {} },
      });

      await tx.event.update({
        where: { id: event.id },
        data: {
          status: "ARCHIVED",
          dataPurgedAt: now,
          archivedSummary: archivedSummary as unknown as Prisma.InputJsonValue,
        },
      });
    });

    purgedIds.push(event.id);
  }

  return NextResponse.json({
    ok: true,
    checkedAt: now.toISOString(),
    purgedCount: purgedIds.length,
    purgedEventIds: purgedIds,
  });
}
