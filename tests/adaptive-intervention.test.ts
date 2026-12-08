import assert from "node:assert/strict";
import test from "node:test";
import {
  acquireInterventionStrategy, applyInterventionStrategy,
} from "../modules/mechanic-intelligence/application/adaptive-intervention";

const cells = ["matchedRetest", "changedConditionBaseline", "changedConditionRetest"] as const;
type Input = Parameters<typeof applyInterventionStrategy>[1];
type Cell = typeof cells[number];
const setup = {
  design: "PUBLIC_CONTROLLED_TWO_FACTOR_BENCH",
  baseline: { evidence: "baseline-204", subject: "specimen-1", symptom: "out-of-limit",
    intervention: "intervention-8", operatingPoint: "original", present: true, phase: "BEFORE" },
  alternateOperatingPoint: "alternate",
  available: cells,
  observations: [],
} satisfies Input;
const observation = (cell: Cell, present: boolean): Input["observations"][number] => ({
  ...setup.baseline,
  evidence: "reading-" + cell,
  present,
  phase: cell === "changedConditionBaseline" ? "BEFORE" : "AFTER",
  operatingPoint: cell === "matchedRetest" ? "original" : "alternate",
});

test("an improved unmatched retest keeps intervention and operating-condition explanations alive", () => {
  const program = acquireInterventionStrategy();
  const report = { ...setup, observations: [observation("changedConditionRetest", false)] };
  const next = applyInterventionStrategy(program, report);
  assert.equal(next?.status, "DISCRIMINATING_RECORD");
  assert.equal(next.outcome, "NO_MATCHED_RETEST");
  assert.deepEqual(next.next, {
    cell: "matchedRetest",
    present: ["condition-associated", "jointly-required"],
    absent: ["intervention-associated", "either-sufficient"],
  });
  const compared = applyInterventionStrategy(program, {
    ...report, observations: [...report.observations, observation("matchedRetest", false)],
  });
  assert.equal(compared?.outcome, "SYMPTOM_ABSENT");
  assert.deepEqual(compared?.compatible, ["intervention-associated", "either-sufficient"]);
  assert.equal(compared.status, "DISCRIMINATING_RECORD");
  assert.equal(compared.next.cell, "changedConditionBaseline");
  assert.equal(applyInterventionStrategy(program, {
    ...report, observations: [...report.observations, observation("matchedRetest", false)],
    available: ["matchedRetest"],
  })?.status, "NO_AUTHORIZED_DISCRIMINATOR");
});

test("held-out hydraulic and electric models verify every available partial observation", () => {
  const program = acquireInterventionStrategy();
  const mechanisms = [
    // A voltage drop across parallel resistive load changes with branch
    // resistance and current. The fault indicator has a fixed voltage limit.
    (repaired: boolean, changed: boolean, r: number, i: number) =>
      (repaired ? r : 0.45) * (changed ? i : 15) > 3,
    // Pressure head is proportional to restriction coefficient and flow squared.
    (repaired: boolean, changed: boolean, k: number, q: number) =>
      (repaired ? k : 3) * (changed ? q : 4) ** 2 > 20,
  ];
  const values = [
    [[0.45, 15], [0.15, 15], [0.45, 5], [0.15, 5], [0.3, 8]],
    [[3, 4], [1, 4], [3, 2], [1, 2], [1.5, 3]],
  ];
  const labels = ["persistent", "intervention-associated", "condition-associated",
    "either-sufficient", "jointly-required"];
  for (const [index, model] of mechanisms.entries()) {
    const expected = values[index].map(([x, y], world) => ({
      label: labels[world],
      readings: [model(true, false, x, y), model(false, true, x, y), model(true, true, x, y)],
    }));
    for (const actual of expected) for (let mask = 0; mask < 8; mask++) {
      const observations = cells.flatMap((cell, i) => mask & (1 << i) ? [observation(cell, actual.readings[i])] : []);
      const result = applyInterventionStrategy(program, { ...setup, observations });
      assert.ok(result);
      const live = expected.filter(row => row.readings.every((value, i) =>
        !(mask & (1 << i)) || actual.readings[i] === value));
      assert.deepEqual(result.compatible, live.map(row => row.label));
      if (live.length === 1) assert.equal(result.status, "MODEL_DISTINGUISHED");
      else {
        assert.equal(result.status, "DISCRIMINATING_RECORD");
        const column = cells.indexOf(result.next.cell);
        assert.deepEqual(result.next.present, live.filter(row => row.readings[column]).map(row => row.label));
        assert.deepEqual(result.next.absent, live.filter(row => !row.readings[column]).map(row => row.label));
      }
    }
  }
});

test("invalid provenance, conflicting evidence and tampered public programs do not support a conclusion", () => {
  const program = acquireInterventionStrategy();
  const changed = observation("changedConditionRetest", false);
  for (const edit of [
    { ...changed, subject: "different-unit" },
    { ...changed, symptom: "different-symptom" },
    { ...changed, intervention: "different-job" },
    { ...changed, operatingPoint: "unspecified-load" },
    { ...changed, evidence: setup.baseline.evidence },
  ]) assert.equal(applyInterventionStrategy(program, { ...setup, observations: [edit] }), undefined);
  assert.equal(applyInterventionStrategy(program, { ...setup, observations: [changed, changed] }), undefined);
  const inconsistent = [observation("matchedRetest", false), observation("changedConditionRetest", true)];
  assert.equal(applyInterventionStrategy(program, { ...setup, observations: inconsistent })?.status, "MODEL_CONFLICT");
  program.episodes[0].observed.matchedRetest = false;
  assert.equal(applyInterventionStrategy(program, setup), undefined);
});
