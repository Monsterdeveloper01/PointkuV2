import { prisma } from "@/lib/prisma";
import {
  computeGroupStandings,
  normalizeTournamentFormat,
} from "@/modules/bracket/group-stage";
import { deriveBracketPlacements } from "@/modules/bracket/placements";
import { computeAwardsForCategory } from "@/modules/leaderboard/awards";
import { parseEventRubricConfig } from "@/modules/rubric/validation";
import {
  buildCertificateCode,
  type CertificateRecipient,
} from "./types";

/**
 * Loads all certificate recipients (both AwardRule/Bracket winners and all participants)
 * for an event so both the Editor Preview, Generator, and /verify/[code] share one source of truth.
 */
export async function loadEventCertificateRecipients(
  eventId: string
): Promise<{
  eventTitle: string;
  eventDateFormatted: string;
  eventPin: string;
  recipients: CertificateRecipient[];
} | null> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      modules: {
        where: { module: { slug: "rubric" } },
        take: 1,
        select: { config: true },
      },
      categories: {
        orderBy: { createdAt: "asc" },
      },
      participants: {
        orderBy: [{ category: { name: "asc" } }, { code: "asc" }],
      },
      scores: {
        where: { moduleSlug: "rubric" },
        select: {
          participantId: true,
          judgeName: true,
          scoreData: true,
          totalScore: true,
          createdAt: true,
        },
      },
      penaltyLogs: {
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
      },
      awardRules: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
      matches: {
        orderBy: [{ round: "asc" }, { matchOrder: "asc" }],
        select: {
          id: true,
          categoryId: true,
          groupId: true,
          stage: true,
          round: true,
          participantAId: true,
          participantBId: true,
          scoreA: true,
          scoreB: true,
          isDraw: true,
          winnerId: true,
          status: true,
        },
      },
      tournamentGroups: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          categoryId: true,
          name: true,
          teams: { select: { participantId: true } },
        },
      },
    },
  });

  if (!event) return null;

  const eventRubric = event.modules[0]
    ? parseEventRubricConfig(event.modules[0].config)
    : null;

  const eventDateFormatted = event.eventDate
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
        event.eventDate
      )
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(
        event.createdAt
      );

  const recipients: CertificateRecipient[] = [];

  for (const cat of event.categories) {
    const catParticipants = event.participants.filter(
      (p) => p.categoryId === cat.id
    );
    const catParticipantIds = new Set(catParticipants.map((p) => p.id));

    const makeRecipient = (
      p: { id: string; code: string; name: string },
      awardTitle: string,
      isWinner: boolean,
      tag: string
    ): CertificateRecipient => {
      const certCode = buildCertificateCode(event.judgePin, p.code, tag);
      return {
        key: `${cat.id}:${p.id}:${tag}`,
        participantId: p.id,
        participantCode: p.code,
        participantName: p.name,
        categoryId: cat.id,
        categoryName: cat.name,
        awardTitle,
        isWinner,
        certificateCode: certCode,
        variables: {
          "{{nama_peserta}}": p.name,
          "{{kode_peserta}}": p.code,
          "{{asal_instansi}}": p.name,
          "{{jenjang}}": cat.name,
          "{{gelar_juara}}": awardTitle,
          "{{nama_event}}": event.title,
          "{{tanggal_event}}": eventDateFormatted,
          "{{kode_sertifikat}}": certCode,
        },
      };
    };

    // Winners: Bracket (Knockout / Group-Knockout / Round-Robin) OR AwardRule
    if (cat.format === "BRACKET") {
      const catMatches = event.matches.filter((m) => m.categoryId === cat.id);
      if (normalizeTournamentFormat(cat.tournamentFormat) === "ROUND_ROBIN") {
        const catGroups = event.tournamentGroups.filter(
          (g) => g.categoryId === cat.id
        );
        const multiGroup = catGroups.length > 1;
        for (const g of catGroups) {
          const teamIds = new Set(g.teams.map((t) => t.participantId));
          const gTeams = catParticipants.filter((p) => teamIds.has(p.id));
          const gMatches = catMatches.filter(
            (m) => m.stage === "GROUP" && m.groupId === g.id
          );
          const standings = computeGroupStandings({
            teams: gTeams,
            matches: gMatches,
            pointsWin: cat.pointsWin,
            pointsDraw: cat.pointsDraw,
            pointsLoss: cat.pointsLoss,
          });
          standings
            .filter((row) => row.mp > 0 && row.rank <= 3)
            .forEach((row) => {
              const p = catParticipants.find((x) => x.id === row.participantId);
              if (!p) return;
              const label = multiGroup
                ? `Juara ${row.rank} (${g.name})`
                : `Juara ${row.rank}`;
              recipients.push(
                makeRecipient(p, label, true, `RR${row.rank}`)
              );
            });
        }
      } else {
        const placements = deriveBracketPlacements(catMatches, catParticipants);
        if (placements.champion) {
          recipients.push(makeRecipient(placements.champion, "Juara 1", true, "J1"));
        }
        if (placements.runnerUp) {
          recipients.push(makeRecipient(placements.runnerUp, "Juara 2", true, "J2"));
        }
        placements.semifinalists.forEach((semi, idx) => {
          recipients.push(
            makeRecipient(semi, "Juara 3 Bersama", true, `J3${idx + 1}`)
          );
        });
      }
    } else {
      const catRules = event.awardRules.filter((r) => r.categoryId === cat.id);
      if (catRules.length > 0) {
        const catScores = event.scores.filter((s) =>
          catParticipantIds.has(s.participantId)
        );
        const catPenalties = event.penaltyLogs.filter(
          (l) => l.categoryId === cat.id
        );
        const computed = computeAwardsForCategory({
          rules: catRules,
          participants: catParticipants,
          scores: catScores,
          penaltyLogs: catPenalties,
          rubricConfig: eventRubric?.byCategory[cat.id] ?? null,
        });

        computed.forEach((award, aIdx) => {
          award.winners.forEach((w, wIdx) => {
            recipients.push(
              makeRecipient(
                {
                  id: w.participantId,
                  code: w.participantCode,
                  name: w.participantName,
                },
                w.titleLabel,
                true,
                `A${aIdx + 1}R${wIdx + 1}`
              )
            );
          });
        });
      }
    }

    // All Participants
    for (const p of catParticipants) {
      recipients.push(makeRecipient(p, "Peserta", false, "PSR"));
    }
  }

  return {
    eventTitle: event.title,
    eventDateFormatted,
    eventPin: event.judgePin,
    recipients,
  };
}
