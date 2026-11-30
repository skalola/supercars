export const PILOT_OUTCOMES = ["PURCHASED", "CANCELLED", "UNAVAILABLE", "INSTALLED", "RETURNED", "INCORRECT_FITMENT", "UNRESOLVED"] as const;
export type PilotOutcome = typeof PILOT_OUTCOMES[number];

export function parsePilotPeriod(value: unknown) {
  return value === "7d" ? 7 : value === "90d" ? 90 : 30;
}

export function parsePilotOutcome(input: unknown, now = new Date()) {
  if (!isRecord(input) || !PILOT_OUTCOMES.includes(input.outcome as PilotOutcome)) return null;
  const occurredAt = typeof input.occurredAt === "string" ? new Date(input.occurredAt) : now;
  if (!Number.isFinite(occurredAt.getTime()) || occurredAt > now) return null;
  const evidenceReference = boundedText(input.evidenceReference, 160);
  if (evidenceReference === undefined) return null;
  const revenueMinor = input.revenueMinor === undefined || input.revenueMinor === null ? null : Number(input.revenueMinor);
  if (revenueMinor !== null && (!Number.isInteger(revenueMinor) || revenueMinor < 0 || revenueMinor > 2_000_000_000)) return null;
  const contributionMinor = input.contributionMinor === undefined || input.contributionMinor === null ? null : Number(input.contributionMinor);
  if (contributionMinor !== null && (!Number.isInteger(contributionMinor) || contributionMinor < 0 || contributionMinor > 2_000_000_000)) return null;
  const currency = boundedText(input.currency, 3);
  if (currency === undefined || ((revenueMinor !== null || contributionMinor !== null) && (!currency || !/^[A-Za-z]{3}$/.test(currency)))) return null;
  if (input.outcome !== "PURCHASED" && (revenueMinor !== null || contributionMinor !== null)) return null;
  return { outcome: input.outcome as PilotOutcome, occurredAt, evidenceReference, revenueMinor, contributionMinor, currency: currency?.toUpperCase() ?? null };
}

export function buildControlledPilotComparison(input: { protocolStatus: string; minimumCompletedOutcomes: number; baselineCases: number; assistedCases: number; baselineOutcomes: number; assistedOutcomes: number; baselinePurchased: number; assistedPurchased: number; baselineInstalled: number; assistedInstalled: number; baselineReturned: number; assistedReturned: number; baselineIncorrectFitment: number; assistedIncorrectFitment: number; contribution: { cohort: string; currency: string; amountMinor: number }[] }) {
  const cohort = (name: "BASELINE" | "ASSISTED", cases: number, outcomes: number, purchased: number, installed: number, returned: number, incorrectFitment: number) => ({
    cases, outcomes, purchased, installed, returned, incorrectFitment,
    purchaseRate: outcomes > 0 ? purchased / outcomes : null,
    observedFitmentSuccessRate: installed + incorrectFitment > 0 ? installed / (installed + incorrectFitment) : null,
    completedContributionPer1000: input.contribution.filter((item) => item.cohort === name).map((item) => ({ currency: item.currency, amountMinor: cases > 0 ? Math.round(item.amountMinor * 1000 / cases) : 0 })),
  });
  return {
    assignment: "PARTNER_ASSIGNED",
    protocolStatus: input.protocolStatus,
    status: !["READY", "CLOSED"].includes(input.protocolStatus) ? "PILOT_PROTOCOL_NOT_READY" : input.baselineOutcomes >= input.minimumCompletedOutcomes && input.assistedOutcomes >= input.minimumCompletedOutcomes ? "READY_FOR_CONTROLLED_REVIEW" : "INSUFFICIENT_COMPLETED_OUTCOMES",
    minimumCompletedOutcomesPerCohort: input.minimumCompletedOutcomes,
    baseline: cohort("BASELINE", input.baselineCases, input.baselineOutcomes, input.baselinePurchased, input.baselineInstalled, input.baselineReturned, input.baselineIncorrectFitment),
    assisted: cohort("ASSISTED", input.assistedCases, input.assistedOutcomes, input.assistedPurchased, input.assistedInstalled, input.assistedReturned, input.assistedIncorrectFitment),
    causalClaim: "NOT_ESTABLISHED",
  } as const;
}

function boundedText(value: unknown, max: number) {
  if (value === undefined || value === null || value === "") return null;
  return typeof value === "string" && value.trim().length <= max ? value.trim() : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
