import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canJudgeAccessSection,
  formatJudgeCriteriaSummary,
  getAllowedSectionIds,
} from "@/core/judge-auth";
import { aggregateLeaderboardByCriteria } from "@/modules/leaderboard/criteria-aggregate";
import type { CategoryRubricConfig } from "@/modules/rubric";

describe("judge criteria assignments", () => {
  it("allows all sections when criteriaAssignments is null or empty (legacy compatibility)", () => {
    assert.equal(canJudgeAccessSection(null, "cat-sd", "sec-pbb"), true);
    assert.equal(canJudgeAccessSection({}, "cat-sd", "sec-pbb"), true);
    assert.equal(
      canJudgeAccessSection({ "cat-sd": [] }, "cat-sd", "sec-variasi"),
      true
    );
    assert.deepEqual(
      getAllowedSectionIds(null, "cat-sd", ["sec-pbb", "sec-variasi"]),
      ["sec-pbb", "sec-variasi"]
    );
  });

  it("restricts judge to assigned sectionIds per category", () => {
    const assignments = {
      "cat-sd": ["sec-pbb"],
      "cat-smp": ["sec-pbb"],
    };
    assert.equal(canJudgeAccessSection(assignments, "cat-sd", "sec-pbb"), true);
    assert.equal(
      canJudgeAccessSection(assignments, "cat-sd", "sec-variasi"),
      false
    );
    assert.equal(
      formatJudgeCriteriaSummary(assignments, "cat-sd", [
        { id: "sec-pbb", title: "PBB" },
        { id: "sec-variasi", title: "Variasi & Formasi" },
      ]),
      "PBB"
    );
  });
});

describe("per-sub-criterion leaderboard aggregation", () => {
  it("averages each sub-criterion ONLY among judges who scored it", () => {
    const config: CategoryRubricConfig = {
      weightMode: "MULTIPLIER",
      sections: [
        {
          id: "sec-pbb",
          title: "PBB",
          items: [
            {
              id: "pbb-sikap",
              label: "Sikap Sempurna",
              weight: 2,
              scoringType: "RANGE",
              minScore: 0,
              maxScore: 100,
            },
          ],
        },
        {
          id: "sec-var",
          title: "Variasi",
          items: [
            {
              id: "var-kompak",
              label: "Kekompakan",
              weight: 1,
              scoringType: "RANGE",
              minScore: 0,
              maxScore: 100,
            },
          ],
        },
      ],
    };

    // Juri 1 & Juri 2 judge PBB (80 & 90 -> avg 85, * weight 2 = 170)
    // Juri 3 judges Variasi (60 -> avg 60, * weight 1 = 60)
    // Expected total = 170 + 60 = 230 (NOT divided by 3 judges!)
    const rows = aggregateLeaderboardByCriteria(
      [{ id: "p1", name: "Tim A", code: "P-001" }],
      [
        {
          participantId: "p1",
          judgeName: "Juri 1",
          scoreData: { scores: { "pbb-sikap": 80 } },
          totalScore: 160,
          createdAt: "2026-12-20T01:00:00Z",
        },
        {
          participantId: "p1",
          judgeName: "Juri 2",
          scoreData: { scores: { "pbb-sikap": 90 } },
          totalScore: 180,
          createdAt: "2026-12-20T01:05:00Z",
        },
        {
          participantId: "p1",
          judgeName: "Juri 3",
          scoreData: { scores: { "var-kompak": 60 } },
          totalScore: 60,
          createdAt: "2026-12-20T01:10:00Z",
        },
      ],
      config
    );

    assert.equal(rows[0].averageScore, 230);
    assert.equal(rows[0].judgeCount, 3);
  });
});
