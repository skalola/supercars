import assert from "node:assert/strict";
import test from "node:test";
import { brakeEvidence } from "@/modules/mechanic-intelligence/domain/brake-evidence";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("brake inquiries retrieve their catalog family and scoped guidance", () => {
  for (const [id, family] of Object.entries(brakeEvidence)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["brakes"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.ok(reply.sources.length && !reply.showParts, report);
      if (id === "hard-brake-pedal") assert.equal(reply.urgency, "IMMEDIATE", report);
      else assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
    }
  }
  assert.match(getConsumerGuidance("Hard brake pedal before startup").nextChecks?.[0] ?? "", /identify the assist system/);
  assert.equal(getConsumerGuidance("Hard brake pedal before startup and while driving").urgency, "IMMEDIATE");
});

test("brake safety takes priority over a fault code and a routine ABS or noise inquiry", () => {
  for (const message of ["P0301 and the brake pedal went hard", "P0301 plus a red brake system warning",
    "Intermittent ABS warning and it takes longer to stop", "Pulls when I brake and I can't keep it straight", "My brakes squeal and the car won't stop",
    "The brake pedal went hard so I turned the engine off", "Red brake light is off and on"]) {
    const reply = getConsumerGuidance(message);
    assert.equal(reply.urgency, "IMMEDIATE", message);
    assert.ok(!reply.nextChecks && !reply.showParts);
  }
  assert.equal(getConsumerGuidance("ABS light comes and goes. No red brake light").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("Intermittent ABS warning. Red brake warning is off").urgency, "UNDETERMINED");
  assert.notEqual(getConsumerGuidance("The belt squeals on startup").title, brakeEvidence["brake-squeal"].title);
});

test("a recorded wheel-speed dropout narrows the ABS follow-up without choosing a sensor", () => {
  const initial = "ABS light comes and goes";
  const follow = replayMechanicConversation([initial, "Right front wheel speed drops to zero"], {})?.guidance;
  assert.equal(follow?.nextChecks?.[0], brakeEvidence["intermittent-abs-warning"].checks[1].action);
  assert.ok(!follow?.showParts);
  assert.notEqual(getConsumerGuidance(initial, "No right front wheel speed dropout").nextChecks?.[0], follow?.nextChecks?.[0]);
  assert.equal(getConsumerGuidance(initial, "Now the red brake warning is on").urgency, "IMMEDIATE");
});

test("brake causes require matching architecture, appropriate tests and verified findings", () => {
  for (const familyId of Object.keys(brakeEvidence) as (keyof typeof brakeEvidence)[]) {
    const input = { familyId, requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
    for (const cause of brakeEvidence[familyId].hypotheses) {
      const result = cause.supports[0];
      const verified = { id: result.id, provenance: "VERIFIED_TEST", testConditions: result.requiredTestConditions! } as const;
      for (const incomplete of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, testConditions: verified.testConditions.slice(1) }]) {
        assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
      }
      assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
    }
  }
});
