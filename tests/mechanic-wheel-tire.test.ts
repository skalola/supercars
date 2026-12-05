import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";
import { wheelTireEvidence as families } from "@/modules/mechanic-intelligence/domain/wheel-tire-evidence";

test("wheel and tire families resolve through catalog retrieval and the assistant", () => {
  for (const [id, family] of Object.entries(families)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["wheels-tires"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      const check = report.includes("flashes then stays on") ? families["tire-pressure-warning-with-normal-pressure"].checks[1] : family.checks[0];
      assert.equal(reply.nextChecks?.[0], check.action, report);
      assert.ok(reply.sources.length && !reply.showParts);
    }
  }
  assert.equal(getConsumerGuidance("Left rear tyre keeps losing air").title, families["repeated-tire-pressure-loss"].title);
  assert.equal(retrieveDiagnosticFamily(["Steering wheel shakes at 65 mph"], ["wheels-tires"])?.id, "speed-related-vibration");
  assert.equal(getConsumerGuidance("Steering wheel shakes at 65 mph").title, families["speed-related-vibration"].title);
  assert.match(getConsumerGuidance("Car shakes at 45 mph only when braking").title, /brake and wheel/);
  assert.match(getConsumerGuidance("Car vibrates at highway speed under throttle").title, /under power/);
  assert.match(getConsumerGuidance("Driveshaft vibration").title, /shaft and wheel/);
});

test("a lamp sequence and a cold placard comparison narrow an existing tire-warning inquiry", () => {
  const initial = "TPMS light stays on";
  const checks = families["tire-pressure-warning-with-normal-pressure"].checks;
  for (const [report, check] of [
    ["It flashes for a minute, then stays on", checks[1]],
    ["Actually, it blinks then stays on", checks[1]],
    ["All four cold readings match the placard", checks[2]],
    ["All four match the placard after driving", checks[0]],
    ["All four are at 35 psi", checks[0]],
    ["It never flashes. It stays solid", checks[0]],
  ] as const) {
    assert.equal(replayMechanicConversation([initial, report], {})?.guidance.nextChecks?.[0], check.action, report);
  }
});

test("tire damage escalates ahead of diagnostic codes, monitoring and shopping", () => {
  for (const report of ["P0301 and my tire blew out", "Uneven tread wear and the cords are showing", "Find tires because there is a bubble on the sidewall",
    "My tire is losing air rapidly", "My TPMS light is on and the tire is completely flat"]) {
    const reply = getConsumerGuidance(report);
    assert.equal(reply.urgency, "IMMEDIATE", report);
    assert.ok(!reply.showParts && !reply.nextChecks);
  }
  assert.equal(getConsumerGuidance("Tire keeps losing air. No bulge on the sidewall").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("Uneven tire wear but no visible cords").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("My tire has a shallow inward indentation").urgency, "UNDETERMINED");
});

test("force variation requires measured force, a documented limit and the right test setup", () => {
  const input = { familyId: "speed-related-vibration", requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
  const cause = families["speed-related-vibration"].hypotheses[1];
  const sample = cause.supports[0];
  const spec = sample.measurementRequirement!;
  const reading = { ...spec.readings[0], value: 86, limit: 75, limitReference: "fixture: matching vehicle and tire configuration" };
  const verified = { id: sample.id, provenance: "VERIFIED_TEST", testConditions: sample.requiredTestConditions!, measurement: { conditions: spec.conditions, readings: [reading] } } as const;
  for (const insufficient of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, measurement: { ...verified.measurement, conditions: [] } },
    { ...verified, measurement: { ...verified.measurement, readings: [{ ...reading, limitReference: "" }] } },
    { ...verified, measurement: { ...verified.measurement, readings: [{ ...reading, value: 74 }] } }]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [insufficient] }).status, "INSUFFICIENT_EVIDENCE");
  }
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
});
