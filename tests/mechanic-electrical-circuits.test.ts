import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { electricalCircuitEvidence } from "@/modules/mechanic-intelligence/domain/electrical-circuit-evidence";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("electrical reports retrieve their cited circuit checks across the four families", () => {
  for (const [id, family] of Object.entries(electricalCircuitEvidence)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["electrical-electronics"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
      assert.ok(reply.sources.length && !reply.showParts);
    }
  }
  assert.notEqual(getConsumerGuidance("My engine loses power under acceleration").title, electricalCircuitEvidence["intermittent-power-loss"].title);
  assert.notEqual(getConsumerGuidance("The carpet is wet after rain").title, electricalCircuitEvidence["water-related-electrical-fault"].title);
});

test("a device-specific fuse follow-up narrows the inspection and retains the fuse rating", () => {
  const initial = "My blower fuse keeps blowing";
  const first = getConsumerGuidance(initial);
  assert.match(first.detail, /specified fuse type and rating/);
  const follow = replayMechanicConversation([initial, "Only when I turn the blower on"], {})?.guidance;
  assert.equal(follow?.nextChecks?.[0], electricalCircuitEvidence["fuse-repeatedly-opens"].checks[1].action);
  assert.ok(!follow?.question && !follow?.showParts);
  assert.notEqual(getConsumerGuidance(initial, "Not when I turn the blower on").nextChecks?.[0], follow?.nextChecks?.[0]);
});

test("active road blackout, fuse-box smoke and a flooded EV take priority over routine testing", () => {
  for (const report of ["P0301 and all electrical power cuts out while driving", "Fuse keeps blowing and there is smoke coming from the fuse box",
    "My EV was submerged. Electrical faults after rain"]) {
    const reply = getConsumerGuidance(report);
    assert.equal(reply.urgency, "IMMEDIATE", report);
    assert.ok(!reply.nextChecks && !reply.showParts);
  }
  assert.equal(replayMechanicConversation(["I lost all electrical power", "While driving"], {})?.guidance.urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("Smoke is coming from the fuse box and no warning lights are on").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("Fuse keeps blowing. No smoke coming from the fuse box.").urgency, "UNDETERMINED");
  assert.match(getConsumerGuidance("My EV traction battery fuse keeps blowing").title, /high-voltage circuit/);
});

test("an unstable ground requires a verified voltage drop under load against the applicable limit", () => {
  const input = { familyId: "ground-reference-instability", requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
  const cause = electricalCircuitEvidence["ground-reference-instability"].hypotheses[0];
  const sample = cause.supports[0];
  const spec = sample.measurementRequirement!;
  const reading = { ...spec.readings[0], value: 0.4, limit: 0.1, limitReference: "fixture: matched return circuit" };
  const valid = { id: sample.id, provenance: "VERIFIED_TEST", testConditions: sample.requiredTestConditions!, measurement: { conditions: spec.conditions, readings: [reading] } } as const;
  for (const incomplete of [{ ...valid, provenance: "REPORTED" as const },
    { ...valid, measurement: { ...valid.measurement, conditions: spec.conditions.filter((id) => id !== "circuit-loaded-during-fault") } },
    { ...valid, measurement: { ...valid.measurement, readings: [{ ...reading, limitReference: "" }] } }]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
  }
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [valid] }).candidates[0]?.id, cause.id);
});
