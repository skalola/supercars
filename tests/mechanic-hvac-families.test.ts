import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { hvacEvidence as families } from "@/modules/mechanic-intelligence/domain/hvac-evidence";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("all five HVAC families resolve through catalog retrieval and the consumer Assistant", () => {
  for (const [id, family] of Object.entries(families)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["hvac"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
      assert.ok(reply.sources.length && !reply.showParts, report);
    }
  }
  assert.match(getConsumerGuidance("My EV heater gets cold when stopped").nextChecks?.[0] ?? "", /electric heating/);
  assert.match(getConsumerGuidance("My A/C blows warm with strong airflow", "Only the passenger side is warm").nextChecks?.[0] ?? "", /temperature-door/);
});

test("moving airflow and an audible cabin blower narrow their respective inquiries", () => {
  const cooling = "My A/C is warm on both sides";
  const moving = replayMechanicConversation([cooling, "It gets cold once moving"], {})?.guidance;
  assert.equal(moving?.nextChecks?.[0], families["both-sides-cooling-poorly"].checks[1].action);
  assert.notEqual(getConsumerGuidance(cooling, "It never gets cold once moving").nextChecks?.[0], moving?.nextChecks?.[0]);
  const split = replayMechanicConversation([cooling, "Actually, only the passenger side is warm"], {})?.guidance;
  assert.match(split?.nextChecks?.[0] ?? "", /temperature-door movement/);
  const fan = "My heater fan is dead";
  assert.match(replayMechanicConversation([fan, "Actually, I can hear the blower"], {})?.guidance.nextChecks?.[0] ?? "", /outlets|blower delivery/);
  assert.doesNotMatch(getConsumerGuidance(fan, "I cannot hear the blower").nextChecks?.[0] ?? "", /windshield outlets/);
});

test("active windshield visibility loss, smoke and overheating override HVAC checks", () => {
  for (const report of ["Vents stuck on floor and I can't see through the windshield", "P0301. The windshield is fogged over",
    "Heater fan is dead and smoke is coming from the dash vents", "Heater blows cold at idle and the temperature gauge is in the red"]) {
    const reply = getConsumerGuidance(report);
    assert.equal(reply.urgency, "IMMEDIATE", report);
    assert.ok(!reply.nextChecks && !reply.showParts, report);
  }
  assert.equal(getConsumerGuidance("Vents stuck on defrost but the windshield is clear").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("Cabin fan won't turn on but no smoke from the vents").urgency, "UNDETERMINED");
});

test("a mode door cause cannot be ranked solely from a driver's symptom or an incomplete inspection", () => {
  const familyId = "vent-mode-will-not-change";
  const input = { familyId, requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
  for (const cause of families[familyId].hypotheses) {
    const result = cause.supports[0];
    const verified = { id: result.id, provenance: "VERIFIED_TEST", testConditions: result.requiredTestConditions! } as const;
    for (const incomplete of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, testConditions: verified.testConditions.slice(1) }]) {
      assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
    }
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
  }
});
