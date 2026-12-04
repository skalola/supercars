import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { exhaustEmissionsEvidence as families } from "@/modules/mechanic-intelligence/domain/exhaust-emissions-evidence";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("emissions reports and fault codes reach their source-backed inspections", () => {
  for (const [id, family] of Object.entries(families)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["exhaust-emissions"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
      assert.ok(reply.sources.length && !reply.showParts, report);
    }
  }
});

test("new observations change the exhaust inspection without confirming a repair", () => {
  for (const [id, first, positive, negative] of [
    ["exhaust-leak-or-rattle", "My exhaust rattles. There is a tailpipe rattle", "Only over bumps", "Never over bumps"],
    ["evap-purge-flow-disagreement", "P0496", "Flow was measured while purge was commanded closed", "No flow was measured while purge was commanded closed"],
    ["oxygen-sensor-signal-disagreement", "P0133", "Found an exhaust leak before the sensor", "No exhaust leak before the sensor"],
    ["evap-leak-code", "The scan shows P0456", "The shop saw smoke at the filler seal", "There was no smoke at the filler seal"],
  ] as const) {
    const family = families[id];
    const reply = replayMechanicConversation([first, positive], {})?.guidance;
    assert.equal(reply?.nextChecks?.[0], family.checks[1].action);
    assert.equal(getConsumerGuidance(first, negative).nextChecks?.[0], family.checks[0].action);
  }
});

test("emissions diagnosis respects the powertrain, active safety reports and code scope", () => {
  for (const report of ["My fully electric vehicle shows P0133", "My diesel shows P0455"]) {
    assert.match(getConsumerGuidance(report).detail, /which vehicle and module/);
    assert.ok(!getConsumerGuidance(report).nextChecks?.length);
  }
  for (const report of ["P0456 and exhaust fumes in the cabin", "Exhaust rattle and exhaust is entering the cabin",
    "Incorrect purge flow and gasoline dripping under car"]) {
    const reply = getConsumerGuidance(report);
    assert.equal(reply.urgency, "IMMEDIATE", report);
    assert.ok(!reply.showParts && !reply.nextChecks?.some(check => /purge|valve|filler/.test(check)));
  }
  assert.equal(getConsumerGuidance("Exhaust rattle but no exhaust fumes in the cabin").urgency, "UNDETERMINED");
  assert.match(getConsumerGuidance("P0137 and P0420").otherCodes?.[0] ?? "", /P0420/);
  assert.match(getConsumerGuidance("2023 Subaru Forester, U.S. market, with P0137").vehicleReferences?.[0]?.label ?? "", /09-115-24R/);
});

test("ranking emissions causes requires complete verified tests for applicable equipment", () => {
  for (const familyId of Object.keys(families) as (keyof typeof families)[]) {
    const input = { familyId, requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
    for (const cause of families[familyId].hypotheses) {
      const result = cause.supports[0];
      const complete = { id: result.id, provenance: "VERIFIED_TEST", testConditions: result.requiredTestConditions! } as const;
      for (const partial of [{ ...complete, provenance: "REPORTED" as const }, { ...complete, testConditions: complete.testConditions.slice(1) }]) {
        assert.equal(rankDiagnosticHypotheses({ ...input, findings: [partial] }).status, "INSUFFICIENT_EVIDENCE");
      }
      assert.equal(rankDiagnosticHypotheses({ ...input, findings: [complete] }).candidates[0]?.id, cause.id);
    }
  }
});
