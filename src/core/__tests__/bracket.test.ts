import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateSingleEliminationFromSlots,
  generateSingleEliminationMatches,
  getRoundLabel,
  validateBracketSlots,
} from "@/modules/bracket/generate";

describe("single-elimination bracket generator", () => {
  it("generates exact matches for power-of-2 participants (8 teams)", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
    const matches = generateSingleEliminationMatches(ids, "SEEDED");

    assert.equal(matches.length, 7); // 4 + 2 + 1
    const r1 = matches.filter((m) => m.round === 1);
    const r2 = matches.filter((m) => m.round === 2);
    const r3 = matches.filter((m) => m.round === 3);
    assert.equal(r1.length, 4);
    assert.equal(r2.length, 2);
    assert.equal(r3.length, 1);

    assert.equal(r1.every((m) => m.status === "PENDING"), true);
    assert.equal(r1[0].participantAId, "p1");
    assert.equal(r1[0].participantBId, "p2");
    assert.equal(r3[0].nextTempId, null);
  });

  it("handles non-power-of-2 participants (5 teams) with automatic BYE advancement", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5"];
    const matches = generateSingleEliminationMatches(ids, "SEEDED");

    assert.equal(matches.length, 7); // bracket size 8 -> 4 + 2 + 1
    const r1 = matches.filter((m) => m.round === 1);
    const r2 = matches.filter((m) => m.round === 2);

    const byes = r1.filter((m) => m.status === "FINISHED");
    assert.equal(byes.length, 3);
    assert.equal(byes[0].winnerId, "p1");
    assert.equal(byes[1].winnerId, "p2");
    assert.equal(byes[2].winnerId, "p3");

    // Round 2 should already have p1 vs p2 in match 1, and p3 waiting in match 2
    assert.equal(r2[0].participantAId, "p1");
    assert.equal(r2[0].participantBId, "p2");
    assert.equal(r2[1].participantAId, "p3");
    assert.equal(r2[1].participantBId, null);

    // Match 4 in round 1 is p4 vs p5 and still PENDING
    assert.equal(r1[3].participantAId, "p4");
    assert.equal(r1[3].participantBId, "p5");
    assert.equal(r1[3].status, "PENDING");
  });

  it("throws when fewer than 2 participants are supplied", () => {
    assert.throws(() => generateSingleEliminationMatches(["p1"]));
  });

  it("labels rounds accurately", () => {
    assert.equal(getRoundLabel(3, 3), "Final");
    assert.equal(getRoundLabel(2, 3), "Semifinal");
    assert.equal(getRoundLabel(1, 3), "Perempat Final");
    assert.equal(getRoundLabel(1, 4), "Babak 16 Besar");
  });

  it("validates custom drag-and-drop slots and blocks errors", () => {
    const validIds = ["p1", "p2", "p3"];
    // Missing participant
    assert.equal(
      validateBracketSlots(["p1", "p2", null, null], validIds).ok,
      false
    );
    // Duplicate participant
    assert.equal(
      validateBracketSlots(["p1", "p1", "p2", "p3"], validIds).ok,
      false
    );
    // Empty match (null vs null)
    assert.equal(
      validateBracketSlots(["p1", "p2", null, null], ["p1", "p2"]).ok,
      false
    );
    // Valid 4-slot with 1 BYE
    const okCheck = validateBracketSlots(["p1", null, "p2", "p3"], validIds);
    assert.equal(okCheck.ok, true);
    assert.equal(okCheck.byeCount, 1);

    const built = generateSingleEliminationFromSlots(
      ["p1", null, "p2", "p3"],
      validIds
    );
    const r1 = built.filter((m) => m.round === 1);
    const r2 = built.filter((m) => m.round === 2);
    assert.equal(r1[0].status, "FINISHED");
    assert.equal(r1[0].winnerId, "p1");
    assert.equal(r2[0].participantAId, "p1");
  });
});
