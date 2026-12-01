import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { cycleApprovalSchema, rehearsePartsCycle } from "@/scripts/lib/parts-cycle-preflight";

const hash = (file: string) => createHash("sha256").update(file).digest("hex");
const checksum = hash("example catalog");
const acceptance = JSON.stringify({
  mode: "retailer", datasetRevisionId: "approved-revision", revisionChecksum: checksum,
  requestedScenarios: 12, attemptedScenarios: 12, passingScenarios: 12, unsupportedPositiveTurns: 0,
});
const shadow = JSON.stringify({
  organizationId: "fixture-retailer", mode: "SHADOW", month: "2026-10",
  statement: { mode: "SHADOW", rateVersion: "parts-pilot-v1-draft", lines: [
    { meter: "input", units: "1250000" }, { meter: "output", units: "350000" }, { meter: "deterministic", units: "5600" },
  ] },
  recorded: [{ disposition: "MEASURED", runs: 2 }, { disposition: "DETERMINISTIC", runs: 5600 }, { disposition: "UNKNOWN_USAGE", runs: 1 }],
  waivedRuns: 3,
});
const now = new Date("2026-11-10T00:00:00Z");
const approval = cycleApprovalSchema.parse({
  organizationId: "fixture-retailer", shadowMonth: "2026-10", firstPaidMonth: "2026-12",
  approvalReferences: { signedAgreement: "agreement", retailerAcceptance: "acceptance", reconciledShadowStatement: "statement",
    spendControlTest: "controls", providerProcessingReview: "processing", financeApproval: "finance" },
  supportOwner: "support operator", billingOwner: "billing operator", billingHold: false, setupFee: "include-in-first-cycle",
  shadowStatementSha256: hash(shadow), acceptanceReportSha256: hash(acceptance),
  approvedDatasetRevisionId: "approved-revision", approvedRevisionChecksum: checksum,
  expectedShadowUsage: { input: "1250000", output: "350000", deterministic: "5600" }, expectedUnknownUsage: 1,
  rate: { version: "fixture-signed-v1", currency: "USD", licenseCents: 75000, setupCents: 250000, overageCeilingCents: 10000, meters: {
    input: { included: 1000000, rateCents: 400, rateUnits: 1000000 },
    output: { included: 250000, rateCents: 1200, rateUnits: 1000000 },
    deterministic: { included: 5000, rateCents: 3, rateUnits: 1 },
  } },
});

test("rehearses signed terms against the reconciled ledger without treating shadow usage as collectible", () => {
  const preview = rehearsePartsCycle(approval, shadow, acceptance, now);
  assert.equal(preview.mode, "REHEARSAL");
  assert.equal(preview.readyForReview, true);
  assert.equal(preview.projection?.subtotalCents, "327020");
  assert.equal(preview.projection?.remainingOverageCents, "7980");
  assert.equal(preview.unknownUsageRuns, 1);
  assert.equal(rehearsePartsCycle({ ...approval, setupFee: "already-settled" }, shadow, acceptance, now).projection?.subtotalCents, "77020");
  const maximalFees = { ...approval.rate, licenseCents: Number.MAX_SAFE_INTEGER, setupCents: 2 };
  assert.equal(rehearsePartsCycle({ ...approval, rate: maximalFees }, shadow, acceptance, now).projection?.subtotalCents, "9007199254743013");
});

test("blocks a changed statement, mismatched tenant, draft rate, billing hold, or exceeded cap", () => {
  const result = rehearsePartsCycle({
    ...approval, billingHold: true, organizationId: "other-org", expectedUnknownUsage: 0,
    rate: { ...approval.rate, version: "draft", overageCeilingCents: 2000 },
  }, `${shadow}\n`, acceptance, now);
  assert.equal(result.readyForReview, false);
  assert.deepEqual(result.blockers, [
    "SHADOW_SCOPE_MISMATCH", "SHADOW_FILE_CHANGED", "BILLING_ON_HOLD", "DRAFT_RATE_CARD",
    "UNRECONCILED_UNKNOWN_USAGE", "PROJECTED_OVERAGE_EXCEEDS_CAP",
  ]);
  assert.equal(result.projection?.exceedsSignedCap, true);
  assert.equal(result.projection?.remainingOverageCents, "0");
});

test("rejects synthetic, incomplete, or wrong-revision pilot evidence even if the file hash matches", () => {
  const replaced = JSON.stringify({
    ...JSON.parse(acceptance), mode: "synthetic", revisionChecksum: null,
    passingScenarios: 11, unsupportedPositiveTurns: 1,
  });
  const result = rehearsePartsCycle({ ...approval, acceptanceReportSha256: hash(replaced) }, shadow, replaced, now);
  assert.deepEqual(result.blockers, ["ACCEPTANCE_REVISION_MISMATCH", "RETAILER_ACCEPTANCE_INCOMPLETE"]);
});

test("requires a closed shadow month and reconciled meter quantities", () => {
  const open = new Date("2026-10-10T00:00:00Z");
  const result = rehearsePartsCycle({
    ...approval, firstPaidMonth: "2026-10", expectedShadowUsage: { ...approval.expectedShadowUsage, deterministic: BigInt(4) },
  }, shadow, acceptance, open);
  assert.deepEqual(result.blockers, ["SHADOW_PERIOD_OPEN", "FIRST_PAID_PERIOD_INVALID", "SHADOW_USAGE_MISMATCH"]);
});
