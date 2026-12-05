import assert from "node:assert/strict";
import test from "node:test";
import { runSyntheticMechanicRetrieval } from "@/modules/benchmarking/domain/mechanic-retrieval-fixtures";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

test("normalization recovers paraphrases while preserving safety and applicability controls", () => {
  const report = runSyntheticMechanicRetrieval();
  assert.deepEqual(report.literal, { exact: 19, incorrectReferences: 0, missedMatches: 6 });
  assert.deepEqual(report.normalized, { exact: report.cases, incorrectReferences: 0, missedMatches: 0 });
  assert.ok(report.results.some(({ normalized }) => normalized.actual === "SAFETY_FIRST"));
});

test("consumer guidance treats original sale and current location as separate facts", () => {
  const symptom = "2024 Subaru Ascent. It jolts when I step on the brake with A/C engaged.";
  assert.equal(getConsumerGuidance(symptom, "Originally sold in Canada. It is now in the United States.").vehicleReferences, undefined);
  const domestic = getConsumerGuidance(symptom, "It was initially made in the U.S. and first sold in the United States.");
  assert.deepEqual(domestic.vehicleReferences?.[0]?.missingDetails, []);
  assert.match(domestic.vehicleReferences?.[0]?.label ?? "", /Subaru bulletin 16-151-24R/);
});
