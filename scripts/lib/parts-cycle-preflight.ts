import { createHash } from "node:crypto";
import { z } from "zod";
import { PARTS_SHADOW_RATE, pricePartsUsage, type PartsUsage } from "../../modules/enterprise-billing/domain/parts-shadow-billing";

const reference = z.string().trim().min(1).max(160);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const month = z.string().regex(/^20\d{2}-(?:0[1-9]|1[0-2])$/);
const quantity = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const units = z.string().regex(/^(0|[1-9][0-9]{0,18})$/).transform((value) => BigInt(value));
const meter = z.strictObject({ included: quantity, rateCents: quantity, rateUnits: quantity.positive() });
const signedRate = z.strictObject({
  version: reference,
  currency: z.literal("USD"),
  licenseCents: quantity,
  setupCents: quantity,
  overageCeilingCents: quantity,
  meters: z.strictObject({ input: meter, output: meter, deterministic: meter }),
});

export const cycleApprovalSchema = z.strictObject({
  organizationId: reference,
  shadowMonth: month,
  firstPaidMonth: month,
  approvalReferences: z.strictObject({
    signedAgreement: reference,
    retailerAcceptance: reference,
    reconciledShadowStatement: reference,
    spendControlTest: reference,
    providerProcessingReview: reference,
    financeApproval: reference,
  }),
  supportOwner: reference,
  billingOwner: reference,
  billingHold: z.boolean(),
  setupFee: z.enum(["include-in-first-cycle", "already-settled", "waived"]),
  shadowStatementSha256: hash,
  acceptanceReportSha256: hash,
  approvedDatasetRevisionId: reference,
  approvedRevisionChecksum: hash,
  expectedShadowUsage: z.strictObject({ input: units, output: units, deterministic: units }),
  expectedUnknownUsage: quantity,
  rate: signedRate,
});

const shadowDocument = z.object({
  organizationId: reference,
  month,
  mode: z.literal("SHADOW"),
  statement: z.object({
    mode: z.literal("SHADOW"),
    rateVersion: z.literal(PARTS_SHADOW_RATE.version),
    lines: z.array(z.object({ meter: z.enum(["input", "output", "deterministic"]), units })).length(3),
  }).nullable(),
  waivedRuns: quantity,
  recorded: z.array(z.object({ disposition: z.enum(["DETERMINISTIC", "MEASURED", "UNKNOWN_USAGE", "WAIVED"]), runs: quantity })).max(4),
});

const acceptanceDocument = z.object({
  mode: z.enum(["retailer", "synthetic"]),
  datasetRevisionId: reference,
  revisionChecksum: hash.nullable(),
  requestedScenarios: quantity.positive(),
  attemptedScenarios: quantity,
  passingScenarios: quantity,
  unsupportedPositiveTurns: quantity,
});

export function rehearsePartsCycle(
  approval: z.infer<typeof cycleApprovalSchema>,
  shadowFile: string,
  acceptanceFile: string,
  now = new Date(),
) {
  const blockers: string[] = [];
  const shadow = shadowDocument.parse(JSON.parse(shadowFile));
  const acceptance = acceptanceDocument.parse(JSON.parse(acceptanceFile));
  const sha256 = createHash("sha256").update(shadowFile).digest("hex");
  const currentMonth = now.toISOString().slice(0, 7);
  if (approval.shadowMonth >= currentMonth) blockers.push("SHADOW_PERIOD_OPEN");
  if (approval.firstPaidMonth < currentMonth || approval.firstPaidMonth <= approval.shadowMonth) blockers.push("FIRST_PAID_PERIOD_INVALID");
  if (approval.organizationId !== shadow.organizationId || approval.shadowMonth !== shadow.month) blockers.push("SHADOW_SCOPE_MISMATCH");
  if (approval.shadowStatementSha256 !== sha256) blockers.push("SHADOW_FILE_CHANGED");
  if (approval.acceptanceReportSha256 !== createHash("sha256").update(acceptanceFile).digest("hex")) blockers.push("ACCEPTANCE_FILE_CHANGED");
  if (acceptance.datasetRevisionId !== approval.approvedDatasetRevisionId || acceptance.revisionChecksum !== approval.approvedRevisionChecksum) {
    blockers.push("ACCEPTANCE_REVISION_MISMATCH");
  }
  if (acceptance.mode !== "retailer" || acceptance.passingScenarios !== acceptance.requestedScenarios
    || acceptance.attemptedScenarios !== acceptance.requestedScenarios || acceptance.unsupportedPositiveTurns !== 0) {
    blockers.push("RETAILER_ACCEPTANCE_INCOMPLETE");
  }
  if (approval.billingHold) blockers.push("BILLING_ON_HOLD");
  if (approval.rate.version.toLowerCase().includes("draft")) blockers.push("DRAFT_RATE_CARD");

  const reportedUsage = Object.fromEntries(shadow.statement?.lines.map(({ meter, units }) => [meter, units]) ?? []);
  if (!shadow.statement || Object.keys(reportedUsage).length !== 3) blockers.push("SHADOW_METERS_MISSING");
  if (new Set(shadow.recorded.map(({ disposition }) => disposition)).size !== shadow.recorded.length) blockers.push("SHADOW_OUTCOMES_DUPLICATED");
  const recorded = new Map(shadow.recorded.map(({ disposition, runs }) => [disposition, runs]));
  if (!recorded.get("DETERMINISTIC") && !recorded.get("MEASURED")) blockers.push("NO_MEASURED_PILOT_USAGE");
  const unknownUsageRuns = recorded.get("UNKNOWN_USAGE") ?? 0;
  if (unknownUsageRuns !== approval.expectedUnknownUsage) blockers.push("UNRECONCILED_UNKNOWN_USAGE");
  const summary = {
    mode: "REHEARSAL" as const, organizationId: approval.organizationId,
    shadowMonth: approval.shadowMonth, firstPaidMonth: approval.firstPaidMonth,
    shadowStatementSha256: sha256,
    trackedOwners: { support: approval.supportOwner, billing: approval.billingOwner },
    waivedRuns: shadow.waivedRuns, unknownUsageRuns,
  };

  if (!completeUsage(reportedUsage)) return { ...summary, blockers, projection: null, readyForReview: false };
  if (reportedUsage.deterministic !== BigInt(recorded.get("DETERMINISTIC") ?? 0)
    || (!recorded.get("MEASURED") && (reportedUsage.input > BigInt(0) || reportedUsage.output > BigInt(0)))) {
    blockers.push("SHADOW_TOTALS_INCONSISTENT");
  }
  if (Object.entries(approval.expectedShadowUsage).some(([name, value]) => reportedUsage[name as keyof PartsUsage] !== value)) {
    blockers.push("SHADOW_USAGE_MISMATCH");
  }
  const includeSetup = approval.setupFee === "include-in-first-cycle";
  const { exceedsOverageCeiling, ...totals } = pricePartsUsage(reportedUsage, approval.rate, includeSetup);
  if (exceedsOverageCeiling) blockers.push("PROJECTED_OVERAGE_EXCEEDS_CAP");

  return {
    ...summary, blockers, readyForReview: blockers.length === 0,
    projection: { ...totals, exceedsSignedCap: exceedsOverageCeiling, setupFeeTreatment: approval.setupFee },
  };
}

function completeUsage(usage: Partial<PartsUsage>): usage is PartsUsage {
  return usage.input !== undefined && usage.output !== undefined && usage.deterministic !== undefined;
}
