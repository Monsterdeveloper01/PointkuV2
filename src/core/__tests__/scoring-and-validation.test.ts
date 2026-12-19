import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canJudgeAccessCategory } from "@/core/judge-auth";
import { aggregateLeaderboard } from "@/modules/leaderboard/aggregate";
import { DEFAULT_TIER_GROUPS } from "@/modules/rubric";
import {
  validateCategoryJudgeScores,
  validateCategoryRubricConfig,
} from "@/modules/rubric/validation";

describe("hierarchical rubric validation & scoring", () => {
  it("supports MULTIPLIER mode with mixed TIERED and RANGE sub-criteria", () => {
    const configResult = validateCategoryRubricConfig({
      weightMode: "MULTIPLIER",
      sections: [
        {
          id: "gerakan-tempat",
          title: "Gerakan di Tempat",
          items: [
            {
              id: "posisi-sempurna",
              label: "Posisi Sempurna",
              weight: 2,
              scoringType: "TIERED",
              tiers: DEFAULT_TIER_GROUPS,
            },
            {
              id: "kerapihan",
              label: "Kerapihan Barisan",
              weight: 1,
              scoringType: "RANGE",
              minScore: 1,
              maxScore: 100,
            },
          ],
        },
      ],
    });

    assert.equal(configResult.ok, true);
    if (!configResult.ok) return;

    // 7 * 2 + 85 * 1 = 99
    const scoreResult = validateCategoryJudgeScores(
      configResult.data,
      { "posisi-sempurna": 7, kerapihan: 85 },
      "Rapi sekali",
      "cat-sma"
    );
    assert.equal(scoreResult.ok, true);
    if (!scoreResult.ok) return;
    assert.equal(scoreResult.totalScore, 99);
    assert.equal(scoreResult.scoreData.categoryId, "cat-sma");
  });

  it("rejects TIERED value not in configured options and RANGE out of bounds", () => {
    const configResult = validateCategoryRubricConfig({
      weightMode: "MULTIPLIER",
      sections: [
        {
          id: "s1",
          title: "PBB",
          items: [
            {
              id: "i1",
              label: "Sikap",
              weight: 1,
              scoringType: "TIERED",
              tiers: DEFAULT_TIER_GROUPS,
            },
            {
              id: "i2",
              label: "Danton",
              weight: 1,
              scoringType: "RANGE",
              minScore: 10,
              maxScore: 50,
            },
          ],
        },
      ],
    });
    assert.equal(configResult.ok, true);
    if (!configResult.ok) return;

    assert.equal(
      validateCategoryJudgeScores(configResult.data, { i1: 99, i2: 30 }).ok,
      false
    );
    assert.equal(
      validateCategoryJudgeScores(configResult.data, { i1: 5, i2: 5 }).ok,
      false
    );
  });

  it("enforces exact 100% weight in PERCENTAGE mode and normalizes totalScore", () => {
    const bad = validateCategoryRubricConfig({
      weightMode: "PERCENTAGE",
      sections: [
        {
          id: "s1",
          title: "Utama",
          items: [
            {
              id: "i1",
              label: "A",
              weight: 40,
              scoringType: "RANGE",
              minScore: 0,
              maxScore: 100,
            },
            {
              id: "i2",
              label: "B",
              weight: 50,
              scoringType: "RANGE",
              minScore: 0,
              maxScore: 100,
            },
          ],
        },
      ],
    });
    assert.equal(bad.ok, false);

    const good = validateCategoryRubricConfig({
      weightMode: "PERCENTAGE",
      sections: [
        {
          id: "s1",
          title: "Utama",
          items: [
            {
              id: "i1",
              label: "A",
              weight: 60,
              scoringType: "RANGE",
              minScore: 0,
              maxScore: 100,
            },
            {
              id: "i2",
              label: "B",
              weight: 40,
              scoringType: "TIERED",
              tiers: [{ id: "t1", label: "NILAI", values: [5, 10] }],
            },
          ],
        },
      ],
    });
    assert.equal(good.ok, true);
    if (!good.ok) return;

    // 80/100 * 60 = 48, 5/10 * 40 = 20 -> 68
    const scored = validateCategoryJudgeScores(good.data, { i1: 80, i2: 5 });
    assert.equal(scored.ok, true);
    if (!scored.ok) return;
    assert.equal(scored.totalScore, 68);
  });

  it("rejects duplicate numeric values across TIERED predicate groups", () => {
    const dup = validateCategoryRubricConfig({
      weightMode: "MULTIPLIER",
      sections: [
        {
          id: "s1",
          title: "PBB",
          items: [
            {
              id: "i1",
              label: "Sikap",
              weight: 1,
              scoringType: "TIERED",
              tiers: [
                { id: "cukup", label: "CUKUP", values: [1, 2, 3] },
                { id: "baik", label: "BAIK", values: [3, 4, 5] },
              ],
            },
          ],
        },
      ],
    });
    assert.equal(dup.ok, false);
  });
});

describe("judge category authorization", () => {
  it("allows all categories when categoryIds is empty, otherwise restricts", () => {
    assert.equal(canJudgeAccessCategory([], "cat-sd"), true);
    assert.equal(canJudgeAccessCategory(["cat-sma", "cat-umum"], "cat-sma"), true);
    assert.equal(canJudgeAccessCategory(["cat-sma", "cat-umum"], "cat-sd"), false);
  });
});

describe("leaderboard aggregation", () => {
  it("averages scores per participant across judges and keeps latest per judge", () => {
    const rows = aggregateLeaderboard(
      [
        { id: "p1", name: "Tim Alfa", code: "P-001" },
        { id: "p2", name: "Tim Beta", code: "P-002" },
        { id: "p3", name: "Tim Gamma", code: "P-003" },
      ],
      [
        {
          participantId: "p1",
          judgeName: "Budi",
          totalScore: 60,
          createdAt: "2026-12-19T08:00:00Z",
        },
        {
          participantId: "p1",
          judgeName: "budi",
          totalScore: 80,
          createdAt: "2026-12-19T09:00:00Z",
        },
        {
          participantId: "p1",
          judgeName: "Sari",
          totalScore: 90,
          createdAt: "2026-12-19T09:10:00Z",
        },
        {
          participantId: "p2",
          judgeName: "Budi",
          totalScore: 92,
          createdAt: "2026-12-19T09:20:00Z",
        },
      ]
    );

    assert.equal(rows[0].participantId, "p2");
    assert.equal(rows[0].averageScore, 92);
    assert.equal(rows[0].rank, 1);

    assert.equal(rows[1].participantId, "p1");
    assert.equal(rows[1].averageScore, 85);
    assert.equal(rows[1].judgeCount, 2);
    assert.equal(rows[1].rank, 2);

    assert.equal(rows[2].participantId, "p3");
    assert.equal(rows[2].averageScore, null);
    assert.equal(rows[2].rank, 3);
  });
});
