import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyPenaltyToScore,
  calculatePenaltyDeduction,
  groupPenaltiesByParticipant,
  validatePenaltyLogInput,
  validatePenaltyRuleInput,
} from "@/modules/rubric/penalty";

describe("penalty calculation & validation", () => {
  it("computes totalDeduction and floors finalScore at 0", () => {
    assert.equal(calculatePenaltyDeduction(10, 3), 30);
    assert.equal(calculatePenaltyDeduction(2.5, 4), 10);
    assert.equal(applyPenaltyToScore(85.5, 15), 70.5);
    assert.equal(applyPenaltyToScore(10, 25), 0);
  });

  it("validates penalty rule inputs", () => {
    const ok = validatePenaltyRuleInput({
      name: "Melewati garis batas",
      pointsPerUnit: 10,
      unitLabel: "kejadian",
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.pointsPerUnit, 10);
      assert.equal(ok.data.unitLabel, "kejadian");
    }

    const bad = validatePenaltyRuleInput({
      name: "X",
      pointsPerUnit: -5,
    });
    assert.equal(bad.ok, false);
  });

  it("requires note for manual penalty logs and allows optional note for preset", () => {
    const manualMissingNote = validatePenaltyLogInput({
      isManual: true,
      label: "Telat masuk arena",
      pointsPerUnit: 15,
      qty: 1,
      note: "",
    });
    assert.equal(manualMissingNote.ok, false);

    const manualOk = validatePenaltyLogInput({
      isManual: true,
      label: "Telat masuk arena",
      pointsPerUnit: 15,
      qty: 2,
      note: "Terlambat 2 menit dari panggilan",
    });
    assert.equal(manualOk.ok, true);
    if (manualOk.ok) {
      assert.equal(manualOk.data.totalDeduction, 30);
    }

    const presetOk = validatePenaltyLogInput({
      isManual: false,
      label: "Atribut jatuh",
      pointsPerUnit: 5,
      qty: 3,
    });
    assert.equal(presetOk.ok, true);
    if (presetOk.ok) {
      assert.equal(presetOk.data.totalDeduction, 15);
      assert.equal(presetOk.data.note, null);
    }
  });

  it("groups penalties per participant without mutating scores", () => {
    const grouped = groupPenaltiesByParticipant([
      {
        id: "l1",
        participantId: "p1",
        label: "Garis",
        pointsPerUnit: 10,
        qty: 1,
        totalDeduction: 10,
        note: null,
        recordedBy: "Pengawas A",
        createdAt: new Date(),
      },
      {
        id: "l2",
        participantId: "p1",
        label: "Waktu",
        pointsPerUnit: 5,
        qty: 2,
        totalDeduction: 10,
        note: "Lebih 2 menit",
        recordedBy: "Pengawas B",
        createdAt: new Date(),
      },
    ]);

    assert.equal(grouped.get("p1")?.totalDeduction, 20);
    assert.equal(grouped.get("p1")?.items.length, 2);
    assert.equal(grouped.get("p2"), undefined);
  });
});
