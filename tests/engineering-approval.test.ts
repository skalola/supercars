import assert from "node:assert/strict";
import test from "node:test";
import { engineeringAssertionDigest, parseEngineeringApprovals, selectEngineeringReasoningEvidence } from "@/modules/mechanic-intelligence/application/engineering-approval";
import { getEngineeringAssertion } from "@/modules/mechanic-intelligence/domain/engineering-assertions";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";

const assertion = getEngineeringAssertion("obd-monitor-completion")!;
const record = {
  assertionId: assertion.id, assertionSha256: engineeringAssertionDigest(assertion),
  use: "DEVELOPMENT_PROVIDER_REASONING", reviewer: "Synthetic reviewer", reviewReference: "Fixture only",
  rightsReference: "Fixture only", reviewedAt: "2026-12-01T00:00:00Z", validUntil: "2027-01-01T00:00:00Z",
};
const now = new Date("2026-12-03T00:00:00Z");
const context = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;

test("requires a current assertion fingerprint and channel-specific rights documentation", () => {
  assert.throws(() => parseEngineeringApprovals(JSON.stringify([{ ...record, assertionSha256: "a".repeat(64) }])), /fingerprint/);
  assert.throws(() => parseEngineeringApprovals(JSON.stringify([{ ...record, rightsReference: "" }])));
  assert.throws(() => parseEngineeringApprovals(JSON.stringify([{ ...record, use: "B2B_API" }])));
  assert.throws(() => parseEngineeringApprovals(JSON.stringify([record, record])), /unique/);
});

test("only current relevant approved background reaches an eligible reasoning request", () => {
  const approvals = parseEngineeringApprovals(JSON.stringify([record]));
  assert.deepEqual(selectEngineeringReasoningEvidence(approvals, ["monitor not ready"], new Date(record.validUntil)), []);
  assert.deepEqual(selectEngineeringReasoningEvidence(approvals, ["monitor not ready"], new Date("2026-11-30")), []);
  assert.deepEqual(selectEngineeringReasoningEvidence(approvals, ["My car has a noise"], now), []);
  const observations = ["My car makes a hollow hoot. My scanner says monitor not ready."];
  assert.equal(prepareVehicleReasoning(observations, context).input?.engineeringEvidence, undefined);
  const input = prepareVehicleReasoning(observations, context, approvals, now).input;
  assert.deepEqual(input?.engineeringEvidence, [{ id: assertion.id, relationship: assertion.relationship, assumptions: assertion.assumptions }]);
  assert.equal(prepareVehicleReasoning([...observations, "There are flames under the hood."], context, approvals, now).input, null);
});
