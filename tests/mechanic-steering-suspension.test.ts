import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";
import { steeringSuspensionEvidence as families } from "@/modules/mechanic-intelligence/domain/steering-suspension-evidence";

test("five steering and suspension families resolve through the catalog and consumer entry point", () => {
  for (const [id, family] of Object.entries(families)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["steering-suspension"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      assert.ok(reply.sources.length && !reply.showParts, report);
      if (id === "steering-assist-interruption" || report.includes("suddenly")) assert.equal(reply.urgency, "IMMEDIATE", report);
      else assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
    }
  }
});

test("sudden steering changes and suspension stop warnings override unrelated codes and routine inquiries", () => {
  for (const report of ["P0301 and power steering cuts out", "My suspension keeps bouncing and steering suddenly got heavy",
    "I lost power steering but it came back", "No warning light and steering assist cut out", "Air suspension says stop vehicle", "STOP, vehicle too low", "I have no steering"]) {
    const reply = getConsumerGuidance(report);
    assert.equal(reply.urgency, "IMMEDIATE", report);
    assert.ok(!reply.nextChecks && !reply.showParts);
  }
  assert.equal(replayMechanicConversation(["My steering feels heavy", "Suddenly, while driving"], {})?.guidance.urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("Steering feels heavy. No steering warning.").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("No sudden steering change. One corner sits low").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("There is no suspension stop warning").urgency, "UNDETERMINED");
  assert.notEqual(getConsumerGuidance("Steering wanders on the highway").title, families["steering-wheel-off-center"].title);
  assert.match(getConsumerGuidance("Clunk over bumps").title, /bump-related/);
});

test("parked height guidance requires both air support and an observed height drop", () => {
  const inquiry = "One corner sits low";
  const airCheck = families["uneven-ride-height"].checks[1].action;
  const follow = replayMechanicConversation([inquiry, "It has air suspension and drops overnight"], {})?.guidance;
  assert.equal(follow?.nextChecks?.[0], airCheck);
  for (const reply of ["It drops overnight", "It's air suspension", "It drops overnight but does not have air suspension",
    "It has air suspension but never drops overnight", "I thought it had air suspension. It does not have air suspension. It drops overnight"]) assert.notEqual(getConsumerGuidance(inquiry, reply).nextChecks?.[0], airCheck, reply);
});

test("straight tracking and holding against a pull lead to different alignment checks", () => {
  const inquiry = "My steering wheel is off center";
  const centered = families["steering-wheel-off-center"].checks[1].action;
  assert.equal(replayMechanicConversation([inquiry, "It tracks straight"], {})?.guidance.nextChecks?.[0], centered);
  assert.notEqual(getConsumerGuidance(inquiry, "It tracks straight but I have to hold it there").nextChecks?.[0], centered);
  assert.notEqual(getConsumerGuidance(inquiry, "It never tracks straight").nextChecks?.[0], centered);
});

test("configuration and inspection evidence are required before ranking a steering or suspension cause", () => {
  for (const familyId of Object.keys(families) as (keyof typeof families)[]) {
    const input = { familyId, requirements: "CONFIRMED", architecture: "GASOLINE", safety: "UNDETERMINED" } as const;
    for (const cause of families[familyId].hypotheses) {
      const result = cause.supports[0];
      const verified = { id: result.id, provenance: "VERIFIED_TEST", testConditions: result.requiredTestConditions! } as const;
      for (const incomplete of [{ ...verified, provenance: "REPORTED" as const }, { ...verified, testConditions: verified.testConditions.slice(1) }]) {
        assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
      }
      assert.equal(rankDiagnosticHypotheses({ ...input, findings: [verified] }).candidates[0]?.id, cause.id);
    }
  }
});
