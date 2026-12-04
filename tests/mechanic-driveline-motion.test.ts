import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { drivelineMotionEvidence } from "@/modules/mechanic-intelligence/domain/driveline-motion-evidence";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("driveline motion reports retrieve the same sourced checks the driver sees", () => {
  for (const [id, family] of Object.entries(drivelineMotionEvidence)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["driveline"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
      assert.ok(reply.sources.length && !reply.showParts);
    }
  }
});

test("stationary steering and an absent propeller shaft change the applicable check", () => {
  const driver = "Clicking when I turn";
  const follow = replayMechanicConversation([driver, "Also while parked"], {})?.guidance;
  assert.match(follow?.nextChecks?.[0] ?? "", /as the steering moves/);
  assert.notEqual(getConsumerGuidance(driver, "Never while parked").title, follow?.title);
  assert.match(getConsumerGuidance("Driveshaft vibration", "This vehicle has no propeller shaft").detail, /driven half-shafts/);
  assert.equal(getConsumerGuidance(driver, "Now I can't steer").urgency, "IMMEDIATE");
  assert.match(getConsumerGuidance("My AWD binds when turning on dry pavement").title, /drive mode/);
  assert.match(getConsumerGuidance("Car vibrates on acceleration").title, /under power/);
  assert.match(getConsumerGuidance("Clunk over bumps").title, /bump-related/);
});

test("a reported click, frequency match or free play alone cannot rank a driveline cause", () => {
  for (const familyId of Object.keys(drivelineMotionEvidence) as (keyof typeof drivelineMotionEvidence)[]) {
    const input = { familyId, requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
    for (const cause of drivelineMotionEvidence[familyId].hypotheses) {
      const sample = cause.supports[0];
      const verified = { id: sample.id, provenance: "VERIFIED_TEST", testConditions: sample.requiredTestConditions! } as const;
      for (const incomplete of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, testConditions: verified.testConditions.slice(0, -1) }]) {
        assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
      }
      assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
    }
  }
});
