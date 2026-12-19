import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAwardsForCategory,
  validateAwardRuleInput,
} from "@/modules/leaderboard/awards";
import type { CategoryRubricConfig } from "@/modules/rubric";

const SAMPLE_RUBRIC: CategoryRubricConfig = {
  weightMode: "MULTIPLIER",
  sections: [
    {
      id: "sec-pbb",
      title: "PBB",
      items: [
        {
          id: "pbb-1",
          label: "Posisi Sempurna",
          weight: 2,
          scoringType: "RANGE",
          minScore: 1,
          maxScore: 100,
        },
      ],
    },
    {
      id: "sec-kostum",
      title: "Kostum",
      items: [
        {
          id: "kostum-1",
          label: "Kerapihan",
          weight: 1,
          scoringType: "RANGE",
          minScore: 1,
          maxScore: 100,
        },
      ],
    },
  ],
};

describe("award rules validation & calculation", () => {
  it("validates source types and rank ranges", () => {
    assert.equal(
      validateAwardRuleInput({
        name: "Juara Utama",
        sourceType: "TOTAL_FINAL",
        rankStart: 1,
        rankEnd: 3,
      }).ok,
      true
    );

    assert.equal(
      validateAwardRuleInput({
        name: "Juara Kostum",
        sourceType: "CRITERIA",
        criteriaIds: [],
        rankStart: 1,
        rankEnd: 1,
      }).ok,
      false
    );

    assert.equal(
      validateAwardRuleInput({
        name: "Harapan",
        sourceType: "TOTAL_FINAL",
        rankStart: 5,
        rankEnd: 3,
      }).ok,
      false
    );
  });

  it("computes TOTAL_FINAL, TOTAL_RAW, CRITERIA, and tie flags accurately", () => {
    const participants = [
      { id: "p1", code: "P-001", name: "Tim Alpha" },
      { id: "p2", code: "P-002", name: "Tim Beta" },
      { id: "p3", code: "P-003", name: "Tim Gamma" },
    ];

    const scores = [
      // P1: PBB=50 (x2=100), Kostum=80 -> Raw=180, Penalty=20 -> Final=160
      {
        participantId: "p1",
        judgeName: "Juri PBB",
        scoreData: { scores: { "pbb-1": 50 } },
        totalScore: 100,
        createdAt: new Date("2026-01-01T10:00:00Z"),
      },
      {
        participantId: "p1",
        judgeName: "Juri Kostum",
        scoreData: { scores: { "kostum-1": 80 } },
        totalScore: 80,
        createdAt: new Date("2026-01-01T10:01:00Z"),
      },
      // P2: PBB=45 (x2=90), Kostum=80 -> Raw=170, Penalty=0 -> Final=170 (ties Kostum with P1!)
      {
        participantId: "p2",
        judgeName: "Juri PBB",
        scoreData: { scores: { "pbb-1": 45 } },
        totalScore: 90,
        createdAt: new Date("2026-01-01T10:00:00Z"),
      },
      {
        participantId: "p2",
        judgeName: "Juri Kostum",
        scoreData: { scores: { "kostum-1": 80 } },
        totalScore: 80,
        createdAt: new Date("2026-01-01T10:01:00Z"),
      },
      // P3: PBB=40 (x2=80), Kostum=70 -> Raw=150, Penalty=0 -> Final=150
      {
        participantId: "p3",
        judgeName: "Juri PBB",
        scoreData: { scores: { "pbb-1": 40 } },
        totalScore: 80,
        createdAt: new Date("2026-01-01T10:00:00Z"),
      },
      {
        participantId: "p3",
        judgeName: "Juri Kostum",
        scoreData: { scores: { "kostum-1": 70 } },
        totalScore: 70,
        createdAt: new Date("2026-01-01T10:01:00Z"),
      },
    ];

    const penaltyLogs = [
      {
        id: "pen1",
        participantId: "p1",
        label: "Garis",
        pointsPerUnit: 20,
        qty: 1,
        totalDeduction: 20,
        note: null,
        recordedBy: "Pengawas",
        createdAt: new Date(),
      },
    ];

    const results = computeAwardsForCategory({
      rules: [
        {
          id: "r1",
          name: "Juara Umum",
          sourceType: "TOTAL_FINAL",
          rankStart: 1,
          rankEnd: 2,
          sortOrder: 1,
        },
        {
          id: "r2",
          name: "Nilai Murni Terbaik",
          sourceType: "TOTAL_RAW",
          rankStart: 1,
          rankEnd: 1,
          sortOrder: 2,
        },
        {
          id: "r3",
          name: "Juara Kostum",
          sourceType: "CRITERIA",
          criteriaIds: ["sec-kostum"],
          rankStart: 1,
          rankEnd: 2,
          sortOrder: 3,
        },
      ],
      participants,
      scores,
      penaltyLogs,
      rubricConfig: SAMPLE_RUBRIC,
    });

    // TOTAL_FINAL: P2 (170), P1 (160)
    assert.equal(results[0].winners[0].participantId, "p2");
    assert.equal(results[0].winners[0].score, 170);
    assert.equal(results[0].winners[1].participantId, "p1");
    assert.equal(results[0].winners[1].score, 160);

    // TOTAL_RAW: P1 (180)
    assert.equal(results[1].winners[0].participantId, "p1");
    assert.equal(results[1].winners[0].score, 180);

    // CRITERIA (Kostum - Murni): P1 and P2 tie at 80; secondary sort by TOTAL_FINAL picks P2 first
    assert.equal(results[2].winners[0].participantId, "p2");
    assert.equal(results[2].winners[0].isTied, true);
    assert.equal(results[2].winners[1].participantId, "p1");
    assert.equal(results[2].winners[1].isTied, true);

    // CRITERIA_FINAL (Kostum - Setelah Penalti): P2 = 80-0 = 80, P3 = 70-0 = 70, P1 = 80-20 = 60
    const finalCriteria = computeAwardsForCategory({
      rules: [
        {
          id: "r4",
          name: "Kostum Setelah Penalti",
          sourceType: "CRITERIA_FINAL",
          criteriaIds: ["sec-kostum"],
          rankStart: 1,
          rankEnd: 3,
          sortOrder: 1,
        },
      ],
      participants,
      scores,
      penaltyLogs,
      rubricConfig: SAMPLE_RUBRIC,
    });
    assert.equal(finalCriteria[0].winners[0].participantId, "p2");
    assert.equal(finalCriteria[0].winners[0].score, 80);
    assert.equal(finalCriteria[0].winners[0].isTied, false);
    assert.equal(finalCriteria[0].winners[1].participantId, "p3");
    assert.equal(finalCriteria[0].winners[1].score, 70);
    assert.equal(finalCriteria[0].winners[2].participantId, "p1");
    assert.equal(finalCriteria[0].winners[2].score, 60);
  });
});
