import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { engineeringAssertionDigest, parseEngineeringApprovals, prepareEngineeringReview, selectEngineeringReasoningEvidence } from "@/modules/mechanic-intelligence/application/engineering-approval";
import { getEngineeringAssertion } from "@/modules/mechanic-intelligence/domain/engineering-assertions";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { previewEngineeringComparison } from "@/modules/benchmarking/domain/engineering-comparison-preview";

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

test("the A8 review packet deduplicates multi-competency assertions and generates unsigned records", () => {
  const { packet, template } = prepareEngineeringReview("A8");
  assert.equal(packet.assertions.length, 5);
  assert.equal(new Set(template.map(({ assertionId }) => assertionId)).size, 5);
  assert.equal(template.find(({ assertionId }) => assertionId === assertion.id)?.assertionSha256, record.assertionSha256);
  assert.ok(packet.assertions.every(({ reviewStatus }) => reviewStatus === "PENDING_INDEPENDENT_REVIEW"));
  assert.throws(() => parseEngineeringApprovals(JSON.stringify(template)));
  assert.throws(() => prepareEngineeringReview("A1"), /no provider-review candidates/);
});

test("comparison preview detects the evidence delta without transmitting inquiry text", () => {
  const manifest = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8")));
  const cases = manifest.cases.filter(({ split }) => split === "evaluation");
  const sample = "My car makes a hollow hoot. My scanner says monitor not ready.";
  cases[0].input.symptom = sample;
  delete cases[0].input.observations;
  cases[1].input.symptom = "My car makes a hollow hoot.";
  delete cases[1].input.observations;
  cases[2].input.symptom = "My brakes barely work and the pedal goes to the floor.";
  delete cases[2].input.observations;
  const approvals = parseEngineeringApprovals(JSON.stringify([record]));
  const preview = previewEngineeringComparison(manifest, approvals, now);
  assert.equal(preview.providerRequests, 0);
  assert.deepEqual(preview.cases.map(({ status }) => status), ["EVIDENCE_ADDED", "IDENTICAL", "DETERMINISTIC"]);
  assert.deepEqual(preview.cases[0].evidenceIds, [record.assertionId]);
  assert.ok((preview.cases[0].inputByteDelta ?? 0) > 0);
  assert.doesNotMatch(JSON.stringify(preview), /hollow hoot|pedal|Fixture only/);
});
