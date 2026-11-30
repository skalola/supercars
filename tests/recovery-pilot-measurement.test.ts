import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildControlledPilotComparison, parsePilotOutcome, parsePilotPeriod } from "../modules/demand-recovery/domain/pilot-measurement";

test("pilot periods are bounded to supported reporting windows", () => {
  assert.equal(parsePilotPeriod("7d"), 7);
  assert.equal(parsePilotPeriod("90d"), 90);
  assert.equal(parsePilotPeriod("365d"), 30);
});

test("pilot outcome attribution rejects invented or malformed commercial values", () => {
  const now = new Date("2026-11-30T12:00:00.000Z");
  assert.deepEqual(parsePilotOutcome({ outcome: "PURCHASED", revenueMinor: 12500, contributionMinor: 4000, currency: "usd" }, now), { outcome: "PURCHASED", occurredAt: now, evidenceReference: null, revenueMinor: 12500, contributionMinor: 4000, currency: "USD" });
  assert.equal(parsePilotOutcome({ outcome: "UNRESOLVED", revenueMinor: 100, currency: "USD" }, now), null);
  assert.equal(parsePilotOutcome({ outcome: "PURCHASED", revenueMinor: 100 }, now), null);
  assert.equal(parsePilotOutcome({ outcome: "PURCHASED", occurredAt: "2026-12-01T00:00:00.000Z" }, now), null);
  assert.equal(parsePilotOutcome({ outcome: "RETURNED", contributionMinor: 100, currency: "USD" }, now), null);
});

test("controlled comparison reports contribution per 1,000 without claiming causality", () => {
  const comparison = buildControlledPilotComparison({ protocolStatus: "READY", minimumCompletedOutcomes: 30, baselineCases: 100, assistedCases: 100, baselineOutcomes: 30, assistedOutcomes: 30, baselinePurchased: 6, assistedPurchased: 9, contribution: [{ cohort: "BASELINE", currency: "USD", amountMinor: 20000 }, { cohort: "ASSISTED", currency: "USD", amountMinor: 35000 }] });
  assert.equal(comparison.status, "READY_FOR_CONTROLLED_REVIEW");
  assert.equal(comparison.baseline.completedContributionPer1000[0].amountMinor, 200000);
  assert.equal(comparison.assisted.completedContributionPer1000[0].amountMinor, 350000);
  assert.equal(comparison.causalClaim, "NOT_ESTABLISHED");
});

test("controlled comparison remains gated until its protocol is ready", () => {
  const comparison = buildControlledPilotComparison({ protocolStatus: "DRAFT", minimumCompletedOutcomes: 30, baselineCases: 100, assistedCases: 100, baselineOutcomes: 100, assistedOutcomes: 100, baselinePurchased: 10, assistedPurchased: 20, contribution: [] });
  assert.equal(comparison.status, "PILOT_PROTOCOL_NOT_READY");
});

test("pilot measurement uses one aggregate query and never invokes execution", () => {
  const source = readFileSync(join(import.meta.dirname, "../lib/enterprise/recovery-pilot-measurement.ts"), "utf8");
  assert.equal((source.match(/\$queryRaw/g) ?? []).length, 1);
  assert.match(source, /externalExecution: "BLOCKED"/);
  assert.doesNotMatch(source, /fetch\(|webhook|quote\.create|order\.create/i);
});
