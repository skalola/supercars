import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { oilLevelEvidence } from "@/modules/mechanic-intelligence/domain/oil-level-evidence";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("oil-level reports retrieve the correct family and its cited check", () => {
  for (const [id, family] of Object.entries(oilLevelEvidence)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["lubrication"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
      assert.ok(reply.sources.length && !reply.showParts && !reply.repairPaths);
    }
  }
});

test("oil service follow-ups retain the leak and new pressure warnings take priority", () => {
  const reports = ["My engine is leaking oil", "It started right after an oil change"];
  assert.equal(replayMechanicConversation(reports, {})?.guidance.title, oilLevelEvidence["oil-leak-after-service"].title);
  assert.equal(replayMechanicConversation([...reports, "Now the red oil light is on"], {})?.guidance.urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("Oil level keeps dropping, no oil pressure warning").title, oilLevelEvidence["oil-level-loss"].title);
  assert.equal(getConsumerGuidance("No oil pressure warning at first, but now the oil pressure light is on").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("My engine oil is pouring out after an oil change").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("I was pouring engine oil and the dipstick reads above full").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("Engine knocking after an oil change").urgency, "IMMEDIATE");
  for (const report of ["The transmission oil level keeps dropping", "My EV is leaking oil"]) {
    assert.match(getConsumerGuidance(report).question ?? "", /which unit/i);
  }
});

test("an over-full reading alone cannot establish dilution", () => {
  const input = { familyId: "oil-overfill", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
  const cause = oilLevelEvidence["oil-overfill"].hypotheses[1];
  const support = cause.supports[0];
  const verified = { id: support.id, provenance: "VERIFIED_TEST", testConditions: support.requiredTestConditions! } as const;
  for (const insufficient of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, testConditions: verified.testConditions.filter((id) => id !== "representative-sample-tested") }]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [insufficient] }).status, "INSUFFICIENT_EVIDENCE");
  }
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
});
