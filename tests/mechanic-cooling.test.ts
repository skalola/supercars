import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { coolingEvidence } from "@/modules/mechanic-intelligence/domain/cooling-evidence";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("cooling reports retrieve distinct catalog families and reach the Assistant", () => {
  for (const [id, family] of Object.entries(coolingEvidence)) {
    const report = family.symptomVariants[0];
    assert.equal(retrieveDiagnosticFamily([report], ["cooling"])?.id, id, report);
    const result = getConsumerGuidance(report);
    assert.equal(result.nextChecks?.[0], family.checks[0].action, report);
    assert.equal(result.pendingCheck, "COOLING_OBSERVATION");
    assert.ok(result.sources.length && !result.showParts);
  }
});

test("cooling codes distinguish slow warm-up, an implausible signal and fan control", () => {
  for (const [code, id] of [["P0128", "slow-warm-up"], ["P0116", "coolant-temperature-reading-disagreement"], ["P0480", "intermittent-cooling-fan"]] as const) {
    assert.equal(getConsumerGuidance(code).nextChecks?.[0], coolingEvidence[id].checks[0].action);
    assert.equal(replayMechanicConversation([code, "Now it’s in the red"], {})?.guidance.urgency, "IMMEDIATE");
  }
  assert.equal(getConsumerGuidance("P0116 and the temperature gauge is at H").urgency, "IMMEDIATE");
  assert.match(getConsumerGuidance("P0128 on my car. It is not battery-electric.").title, /thermostat regulating/i);
  assert.match(getConsumerGuidance("P0128", "The coolant level keeps dropping").nextChecks?.[0] ?? "", /leaks/i);
  assert.match(getConsumerGuidance("My battery-electric car has P0116").title, /affected cooling circuit/i);
  assert.match(getConsumerGuidance("My hybrid has inverter coolant temperature readings disagree").title, /affected cooling circuit/i);
});

test("fan fault ranking requires qualified command and response observations during the fault", () => {
  const input = { familyId: "intermittent-cooling-fan", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
  const cause = coolingEvidence["intermittent-cooling-fan"].hypotheses[1];
  const sample = cause.supports[0];
  const verified = { id: sample.id, provenance: "VERIFIED_TEST", testConditions: sample.requiredTestConditions! } as const;
  for (const insufficient of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, testConditions: verified.testConditions.filter((id) => id !== "command-present-during-dropout") }]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [insufficient] }).status, "INSUFFICIENT_EVIDENCE");
  }
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
});
