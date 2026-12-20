import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { DEMO_EVENT_ID, DEMO_USER_EMAIL } from "../src/core/auth/demo";

function getSchemaFromUrl(connectionString: string): string | undefined {
  try {
    const url = new URL(connectionString);
    return url.searchParams.get("schema") ?? undefined;
  } catch {
    return undefined;
  }
}

const connectionString = process.env.DATABASE_URL ?? "";
const schema = getSchemaFromUrl(connectionString);
const adapter = new PrismaPg(
  { connectionString },
  schema ? { schema } : undefined
);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Menyiapkan data Read-Only Live Demo PointKu...");

  // Random unguessable password so nobody can log in via /login (only /demo/demolive)
  const randomPassword = crypto.randomBytes(24).toString("hex");
  const passwordHash = await bcrypt.hash(randomPassword, 10);

  const demoUser = await prisma.user.upsert({
    where: { email: DEMO_USER_EMAIL },
    update: {
      name: "Pengunjung Demo",
      organizationName: "PointKu Live Demo",
    },
    create: {
      name: "Pengunjung Demo",
      email: DEMO_USER_EMAIL,
      passwordHash,
      organizationName: "PointKu Live Demo",
    },
  });

  // Clean ONLY the dedicated demo event so re-running is strictly idempotent
  const existingDemo = await prisma.event.findUnique({
    where: { id: DEMO_EVENT_ID },
    select: { id: true },
  });
  if (existingDemo) {
    await prisma.event.delete({ where: { id: DEMO_EVENT_ID } });
  }

  const catalogModules = await prisma.module.findMany({
    where: {
      slug: {
        in: ["rubric", "leaderboard", "bracket", "certificate", "ticketing-qr"],
      },
    },
  });

  const eventDate = new Date("2026-12-20T08:00:00+07:00");
  const purgeAt = new Date("2027-03-20T08:00:00+07:00");

  const event = await prisma.event.create({
    data: {
      id: DEMO_EVENT_ID,
      userId: demoUser.id,
      title: "LKBB Nusantara 2026 (Live Demo)",
      description:
        "Event contoh lengkap (Read-Only) untuk mencoba seluruh fitur dashboard panitia, rubrik SUM/AVG, timer segmen, penalti, bracket, juara kustom, dan link rekap privat.",
      judgePin: "DEMO26",
      status: "ACTIVE",
      paymentStatus: "APPROVED",
      eventDate,
      eventEndDate: eventDate,
      retentionMonths: 3,
      dataPurgeAt: purgeAt,
      totalPrice: 75000,
      isRecapLinkEnabled: true,
      showJudgeNamesInRecap: true,
      showJudgeNotesInRecap: true,
      isTicketingEnabled: true,
      enableSupporterSchoolVote: true,
      ticketPaymentInfo:
        "Transfer Bank Jago 108049309555 a.n. Panitia Demo LKBB Nusantara 2026",
      isProtestEnabled: true,
      protestDeadlineAt: new Date("2026-12-27T23:59:59+07:00"),
    },
  });

  // Categories
  const catSD = await prisma.category.create({
    data: { eventId: event.id, name: "SD", format: "RUBRIC" },
  });
  const catSMA = await prisma.category.create({
    data: { eventId: event.id, name: "SMA/SMK", format: "RUBRIC" },
  });
  const catFutsal = await prisma.category.create({
    data: {
      eventId: event.id,
      name: "Futsal Cup",
      format: "BRACKET",
      tournamentFormat: "GROUP_KNOCKOUT",
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      advancePerGroup: 1,
    },
  });

  // Rubric Config (Gerakan di Tempat = AVG, Variasi & Formasi = SUM)
  const makeRubric = (prefix: string) => ({
    weightMode: "MULTIPLIER",
    sections: [
      {
        id: `${prefix}-pbb`,
        title: "Gerakan di Tempat",
        description: "Penilaian rata-rata antar juri PBB",
        judgeAggregation: "AVG",
        items: [
          {
            id: `${prefix}-sikap`,
            label: "Sikap Sempurna",
            weight: 2,
            scoringType: "TIERED",
            tiers: [
              { id: "cukup", label: "CUKUP", values: [1, 2, 3] },
              { id: "baik", label: "BAIK", values: [4, 5, 6] },
              { id: "sangat-baik", label: "SANGAT BAIK", values: [7, 8, 9] },
            ],
          },
          {
            id: `${prefix}-baris`,
            label: "Kerapihan Barisan",
            weight: 1,
            scoringType: "TIERED",
            tiers: [
              { id: "cukup", label: "CUKUP", values: [1, 2, 3] },
              { id: "baik", label: "BAIK", values: [4, 5, 6] },
              { id: "sangat-baik", label: "SANGAT BAIK", values: [7, 8, 9] },
            ],
          },
        ],
      },
      {
        id: `${prefix}-vafor`,
        title: "Variasi & Formasi",
        description: "Total jumlah skor (SUM) dari seluruh juri vafor",
        judgeAggregation: "SUM",
        items: [
          {
            id: `${prefix}-kompak`,
            label: "Kekompakan & Kreativitas",
            weight: 1,
            scoringType: "TIERED",
            tiers: [
              { id: "cukup", label: "CUKUP", values: [1, 2, 3] },
              { id: "baik", label: "BAIK", values: [4, 5, 6] },
              { id: "sangat-baik", label: "SANGAT BAIK", values: [7, 8, 9] },
            ],
          },
        ],
      },
    ],
  });

  const rubricConfig = {
    version: 2,
    byCategory: {
      [catSD.id]: makeRubric("sd"),
      [catSMA.id]: makeRubric("sma"),
    },
  };

  // Attach Modules
  for (const mod of catalogModules) {
    let config: Prisma.InputJsonValue = {};
    if (mod.slug === "rubric") {
      config = rubricConfig as unknown as Prisma.InputJsonValue;
    } else if (mod.slug === "leaderboard") {
      config = { isPublic: true, publishAt: null };
    }
    await prisma.eventModule.create({
      data: { eventId: event.id, moduleId: mod.id, config },
    });
  }

  // Judges
  await prisma.judge.createMany({
    data: [
      {
        eventId: event.id,
        name: "Kapten Budi Santoso",
        categoryIds: [catSD.id, catSMA.id],
        criteriaAssignments: {
          [catSD.id]: ["sd-pbb"],
          [catSMA.id]: ["sma-pbb"],
        },
        canManagePenalty: true,
        canManageTimer: false,
        canManageBracket: false,
      },
      {
        eventId: event.id,
        name: "Adli Pratama",
        categoryIds: [catSD.id, catSMA.id],
        criteriaAssignments: {
          [catSD.id]: ["sd-vafor"],
          [catSMA.id]: ["sma-vafor"],
        },
        canManagePenalty: false,
        canManageTimer: false,
        canManageBracket: false,
      },
      {
        eventId: event.id,
        name: "Rina Wulandari",
        categoryIds: [catSD.id, catSMA.id, catFutsal.id],
        criteriaAssignments: {
          [catSD.id]: ["sd-vafor"],
          [catSMA.id]: ["sma-vafor"],
        },
        canManagePenalty: true,
        canManageTimer: true,
        canManageBracket: true,
      },
    ],
  });

  // SD Participants
  const sdNames = [
    ["SD-01", "SDN 1 Nusantara"],
    ["SD-02", "SDN 2 Merdeka"],
    ["SD-03", "SDI Al-Azhar"],
    ["SD-04", "SDN 4 Garuda"],
    ["SD-05", "SDN 5 Harapan"],
    ["SD-06", "MIN 1 Juara"],
  ];
  const sdParticipants = [];
  for (const [code, name] of sdNames) {
    sdParticipants.push(
      await prisma.participant.create({
        data: {
          eventId: event.id,
          categoryId: catSD.id,
          code,
          name,
          recapToken: `demo-sd-${code}-pointku`,
        },
      })
    );
  }

  // Realistic Scores for SD
  const sdScoresData = [
    { idx: 0, sikap: 9, baris: 8, v1: 8, v2: 7, note1: "Barisan sangat rapi dan tegas.", note2: "Transisi variasi sangat kreatif." },
    { idx: 1, sikap: 7, baris: 7, v1: 6, v2: 6, note1: "Tempo langkah konsisten.", note2: "Formasi penutup perlu diperkuat." },
    { idx: 2, sikap: 8, baris: 9, v1: 9, v2: 8, note1: "Sikap sempurna sangat baik.", note2: "Penerimaan terbaik hari ini!" },
    { idx: 3, sikap: 6, baris: 6, v1: 5, v2: 6, note1: "Cukup kompak, perbaiki hadap kanan.", note2: "Konsep cerita sudah bagus." },
    { idx: 4, sikap: 8, baris: 7, v1: 7, v2: 8, note1: "Suara danton jelas dan lantang.", note2: "Variasi energik dan rapi." },
    { idx: 5, sikap: 5, baris: 6, v1: 5, v2: 5, note1: "Terus berlatih keseragaman.", note2: "Semangat tampil sangat baik." },
  ];

  for (const row of sdScoresData) {
    const p = sdParticipants[row.idx];
    await prisma.score.createMany({
      data: [
        {
          eventId: event.id,
          participantId: p.id,
          moduleSlug: "rubric",
          judgeName: "Kapten Budi Santoso",
          scoreData: {
            categoryId: catSD.id,
            scores: { "sd-sikap": row.sikap, "sd-baris": row.baris },
            notes: row.note1,
          },
          totalScore: row.sikap * 2 + row.baris,
        },
        {
          eventId: event.id,
          participantId: p.id,
          moduleSlug: "rubric",
          judgeName: "Adli Pratama",
          scoreData: {
            categoryId: catSD.id,
            scores: { "sd-kompak": row.v1 },
            notes: row.note2,
          },
          totalScore: row.v1,
        },
        {
          eventId: event.id,
          participantId: p.id,
          moduleSlug: "rubric",
          judgeName: "Rina Wulandari",
          scoreData: {
            categoryId: catSD.id,
            scores: { "sd-kompak": row.v2 },
            notes: "Kekompakan formasi terjaga.",
          },
          totalScore: row.v2,
        },
      ],
    });
  }

  // Penalty Rules & Logs
  const ruleGaris = await prisma.penaltyRule.create({
    data: {
      eventId: event.id,
      categoryId: catSD.id,
      name: "Melewati garis batas lapangan",
      pointsPerUnit: 5,
      unitLabel: "kejadian",
    },
  });
  await prisma.penaltyRule.create({
    data: {
      eventId: event.id,
      categoryId: catSD.id,
      name: "Atribut jatuh di area lomba",
      pointsPerUnit: 3,
      unitLabel: "item",
    },
  });

  await prisma.penaltyLog.create({
    data: {
      eventId: event.id,
      categoryId: catSD.id,
      participantId: sdParticipants[1].id,
      ruleId: ruleGaris.id,
      label: "Melewati garis batas lapangan",
      pointsPerUnit: 5,
      qty: 1,
      totalDeduction: 5,
      note: "Ujung kaki barisan belakang menginjak garis sisi timur.",
      recordedBy: "Kapten Budi Santoso",
    },
  });

  // Timer Config & Logs
  await prisma.timerConfig.create({
    data: {
      eventId: event.id,
      categoryId: catSD.id,
      mode: "SEGMENTED",
      maxTotalSeconds: 540,
      allowCarryOver: true,
      segments: [
        { id: "pbb", name: "PBB", durationSeconds: 360 },
        { id: "vafor", name: "Variasi Formasi", durationSeconds: 180 },
      ],
      gracePeriodSeconds: 10,
      penaltyUnit: "MINUTE",
      penaltyUnitValue: 1,
      penaltyPoints: 5,
      roundingMode: "CEIL",
      maxPenaltyPoints: 30,
    },
  });

  const penTimer = await prisma.penaltyLog.create({
    data: {
      eventId: event.id,
      categoryId: catSD.id,
      participantId: sdParticipants[3].id,
      label: "Kelebihan waktu tampil 00:35 (Total 09:35 / Batas 09:00)",
      pointsPerUnit: 5,
      qty: 1,
      totalDeduction: 5,
      note: "Otomatis dari Timer Lapangan",
      recordedBy: "Rina Wulandari",
    },
  });

  await prisma.timerLog.createMany({
    data: [
      {
        eventId: event.id,
        categoryId: catSD.id,
        participantId: sdParticipants[0].id,
        recordedBy: "Rina Wulandari",
        totalActiveSeconds: 505,
        segmentDurations: [
          { id: "pbb", name: "PBB", limitSeconds: 360, usedSeconds: 320 },
          { id: "vafor", name: "Variasi Formasi", limitSeconds: 180, usedSeconds: 185 },
        ],
        overtimeSeconds: 0,
        calculatedPenalty: 0,
      },
      {
        eventId: event.id,
        categoryId: catSD.id,
        participantId: sdParticipants[3].id,
        recordedBy: "Rina Wulandari",
        totalActiveSeconds: 575,
        segmentDurations: [
          { id: "pbb", name: "PBB", limitSeconds: 360, usedSeconds: 355 },
          { id: "vafor", name: "Variasi Formasi", limitSeconds: 180, usedSeconds: 220 },
        ],
        overtimeSeconds: 35,
        calculatedPenalty: 5,
        appliedPenaltyLogId: penTimer.id,
      },
    ],
  });

  // Award Rules for SD
  await prisma.awardRule.createMany({
    data: [
      {
        eventId: event.id,
        categoryId: catSD.id,
        name: "Juara Umum",
        sourceType: "TOTAL_FINAL",
        rankStart: 1,
        rankEnd: 1,
        sortOrder: 1,
      },
      {
        eventId: event.id,
        categoryId: catSD.id,
        name: "Juara Utama",
        sourceType: "TOTAL_FINAL",
        rankStart: 1,
        rankEnd: 3,
        sortOrder: 2,
      },
      {
        eventId: event.id,
        categoryId: catSD.id,
        name: "Juara Harapan",
        sourceType: "TOTAL_FINAL",
        rankStart: 4,
        rankEnd: 6,
        sortOrder: 3,
      },
      {
        eventId: event.id,
        categoryId: catSD.id,
        name: "Juara Vafor",
        sourceType: "CRITERIA",
        criteriaIds: ["sd-vafor"],
        rankStart: 1,
        rankEnd: 3,
        sortOrder: 4,
      },
    ],
  });

  // SMA/SMK quick sample participants
  const smaNames = [
    ["SMA-01", "SMAN 1 Nusantara"],
    ["SMA-02", "SMKN 2 Teknologi"],
    ["SMA-03", "SMAN 3 Cendekia"],
    ["SMA-04", "MAN 1 Teladan"],
  ];
  for (const [code, name] of smaNames) {
    await prisma.participant.create({
      data: {
        eventId: event.id,
        categoryId: catSMA.id,
        code,
        name,
        recapToken: `demo-sma-${code}-pointku`,
      },
    });
  }

  // Bracket Category (Futsal Cup — 4 Teams)
  const f1 = await prisma.participant.create({
    data: { eventId: event.id, categoryId: catFutsal.id, code: "F-01", name: "SMAN 1 Garuda", recapToken: "demo-futsal-01-pointku" },
  });
  const f2 = await prisma.participant.create({
    data: { eventId: event.id, categoryId: catFutsal.id, code: "F-02", name: "SMAN 4 Elang", recapToken: "demo-futsal-02-pointku" },
  });
  const f3 = await prisma.participant.create({
    data: { eventId: event.id, categoryId: catFutsal.id, code: "F-03", name: "SMK 2 Harapan", recapToken: "demo-futsal-03-pointku" },
  });
  const f4 = await prisma.participant.create({
    data: { eventId: event.id, categoryId: catFutsal.id, code: "F-04", name: "MAN 1 Juara", recapToken: "demo-futsal-04-pointku" },
  });

  // Sample Group Stage (Grup A & Grup B) for Futsal Cup demo
  const groupA = await prisma.tournamentGroup.create({
    data: { eventId: event.id, categoryId: catFutsal.id, name: "Grup A", sortOrder: 0 },
  });
  const groupB = await prisma.tournamentGroup.create({
    data: { eventId: event.id, categoryId: catFutsal.id, name: "Grup B", sortOrder: 1 },
  });
  await prisma.tournamentGroupTeam.createMany({
    data: [
      { groupId: groupA.id, participantId: f1.id },
      { groupId: groupA.id, participantId: f2.id },
      { groupId: groupB.id, participantId: f3.id },
      { groupId: groupB.id, participantId: f4.id },
    ],
  });
  await prisma.match.createMany({
    data: [
      {
        eventId: event.id,
        categoryId: catFutsal.id,
        groupId: groupA.id,
        stage: "GROUP",
        round: 1,
        matchOrder: 1,
        participantAId: f1.id,
        participantBId: f2.id,
        scoreA: 3,
        scoreB: 1,
        winnerId: f1.id,
        isDraw: false,
        status: "FINISHED",
        updatedBy: "Rina Wulandari",
      },
      {
        eventId: event.id,
        categoryId: catFutsal.id,
        groupId: groupB.id,
        stage: "GROUP",
        round: 1,
        matchOrder: 1,
        participantAId: f3.id,
        participantBId: f4.id,
        scoreA: 2,
        scoreB: 2,
        winnerId: null,
        isDraw: true,
        status: "FINISHED",
        updatedBy: "Rina Wulandari",
      },
    ],
  });

  const finalMatch = await prisma.match.create({
    data: {
      eventId: event.id,
      categoryId: catFutsal.id,
      round: 2,
      matchOrder: 1,
      participantAId: f1.id,
      participantBId: f4.id,
      scoreA: 2,
      scoreB: 1,
      status: "LIVE",
      updatedBy: "Rina Wulandari",
    },
  });

  await prisma.match.createMany({
    data: [
      {
        eventId: event.id,
        categoryId: catFutsal.id,
        round: 1,
        matchOrder: 1,
        participantAId: f1.id,
        participantBId: f2.id,
        scoreA: 3,
        scoreB: 1,
        winnerId: f1.id,
        nextMatchId: finalMatch.id,
        nextSlot: "A",
        status: "FINISHED",
        updatedBy: "Rina Wulandari",
      },
      {
        eventId: event.id,
        categoryId: catFutsal.id,
        round: 1,
        matchOrder: 2,
        participantAId: f3.id,
        participantBId: f4.id,
        scoreA: 2,
        scoreB: 4,
        winnerId: f4.id,
        nextMatchId: finalMatch.id,
        nextSlot: "B",
        status: "FINISHED",
        updatedBy: "Rina Wulandari",
      },
    ],
  });

  // Sample Ticketing Tiers, Orders, Protest & Favorite Categories
  const demoTierReg = await prisma.ticketTier.create({
    data: {
      eventId: event.id,
      name: "Tiket Suporter Reguler",
      price: 15000,
      quota: 200,
      soldCount: 3,
      isActive: true,
    },
  });
  await prisma.ticketTier.create({
    data: {
      eventId: event.id,
      name: "VIP / Pembina",
      price: 35000,
      quota: 50,
      soldCount: 1,
      isActive: true,
    },
  });

  const sampleSd = await prisma.participant.findFirst({
    where: { eventId: event.id, code: "SD-01" },
    select: { id: true },
  });
  const sampleSma = await prisma.participant.findFirst({
    where: { eventId: event.id, code: "SMA-01" },
    select: { id: true },
  });

  if (sampleSd) {
    const approvedOrder = await prisma.ticketOrder.create({
      data: {
        eventId: event.id,
        orderToken: "demo-order-approved-001",
        buyerName: "Raka Pratama (Demo)",
        buyerPhone: "081234567890",
        supportedParticipantId: sampleSd.id,
        totalAmount: 30000,
        itemsSummary: [
          {
            tierId: demoTierReg.id,
            tierName: demoTierReg.name,
            unitPrice: 15000,
            qty: 2,
            subtotal: 30000,
          },
        ],
        status: "APPROVED",
        reviewedAt: new Date(),
      },
    });
    await prisma.ticketItem.createMany({
      data: [
        {
          orderId: approvedOrder.id,
          eventId: event.id,
          tierId: demoTierReg.id,
          ticketToken: "demo-ticket-qr-token-001",
          ticketCode: "PK-DM001",
          status: "USED",
          usedAt: new Date(),
        },
        {
          orderId: approvedOrder.id,
          eventId: event.id,
          tierId: demoTierReg.id,
          ticketToken: "demo-ticket-qr-token-002",
          ticketCode: "PK-DM002",
          status: "ACTIVE",
        },
      ],
    });

    await prisma.protestTicket.create({
      data: {
        eventId: event.id,
        participantId: sampleSd.id,
        category: "TIME_PENALTY",
        message:
          "Mohon verifikasi ulang durasi segmen Variasi Formasi tim SD-01 pada menit ke-08:45.",
        status: "IN_REVIEW",
        officialResponse:
          "Tim panitia sedang mencocokkan rekaman timer lapangan. Hasil diumumkan maksimal 15 menit.",
      },
    });
  }

  if (sampleSma) {
    await prisma.ticketOrder.create({
      data: {
        eventId: event.id,
        orderToken: "demo-order-pending-002",
        buyerName: "Siti Rahma (Demo)",
        buyerPhone: "089876543210",
        supportedParticipantId: sampleSma.id,
        totalAmount: 15000,
        itemsSummary: [
          {
            tierId: demoTierReg.id,
            tierName: demoTierReg.name,
            unitPrice: 15000,
            qty: 1,
            subtotal: 15000,
          },
        ],
        status: "PENDING",
      },
    });
  }

  const favPasukan = await prisma.favoriteCategory.create({
    data: {
      eventId: event.id,
      name: "Pasukan Terfavorit",
      sourceType: "IG_MANUAL",
      rankEnd: 3,
      sortOrder: 0,
    },
  });
  const favDanton = await prisma.favoriteCategory.create({
    data: {
      eventId: event.id,
      name: "Danton Terfavorit",
      sourceType: "IG_MANUAL",
      rankEnd: 3,
      sortOrder: 1,
    },
  });
  await prisma.favoriteCategory.create({
    data: {
      eventId: event.id,
      name: "Best Supporter",
      sourceType: "TICKET_SUPPORTER",
      rankEnd: 3,
      sortOrder: 2,
    },
  });
  if (sampleSd && sampleSma) {
    await prisma.favoriteEntry.createMany({
      data: [
        {
          favoriteCategoryId: favPasukan.id,
          participantId: sampleSd.id,
          count: 1240,
          postUrl: "https://instagram.com/pointku.id",
        },
        {
          favoriteCategoryId: favPasukan.id,
          participantId: sampleSma.id,
          count: 980,
          postUrl: "https://instagram.com/pointku.id",
        },
        {
          favoriteCategoryId: favDanton.id,
          participantId: sdParticipants[2]?.id ?? sampleSd.id,
          count: 860,
          postUrl: "https://instagram.com/pointku.id",
        },
        {
          favoriteCategoryId: favDanton.id,
          participantId: sampleSma.id,
          count: 745,
          postUrl: "https://instagram.com/pointku.id",
        },
      ],
    });
  }

  console.log("Seed Live Demo selesai! Akses di: /demo/demolive");
}

main()
  .catch((err) => {
    console.error("Gagal seed Live Demo:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
