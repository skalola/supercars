import type { VehicleResolutionCandidate } from "@/modules/vehicle-resolution/domain/contracts";

export const FITMENT_CONTRACT_VERSION = "1.0.0" as const;

export type FitmentDecision =
  | "VERIFIED_COMPATIBLE"
  | "CONDITIONALLY_COMPATIBLE"
  | "INCOMPATIBLE"
  | "INSUFFICIENT_INFORMATION";

export type FitmentAssertion = {
  id: string;
  outcome: "COMPATIBLE" | "INCOMPATIBLE";
  makeId: string | null;
  modelId: string | null;
  yearStart: number | null;
  yearEnd: number | null;
  variant: string | null;
  engine: string | null;
  transmission: string | null;
  drivetrain: string | null;
  confidence: string;
  source: string | null;
};

export type FitmentPart = {
  componentTypeId?: string | null;
  id: string;
  name: string;
  partNumber: string | null;
  assertions: FitmentAssertion[];
};

export function evaluatePartFitment({
  vehicle,
  part,
}: {
  vehicle: VehicleResolutionCandidate;
  part: FitmentPart;
}) {
  const relevant = part.assertions.filter((assertion) =>
    (!assertion.makeId || assertion.makeId === vehicle.makeId)
    && (!assertion.modelId || assertion.modelId === vehicle.modelId) && baseRangeMatches(assertion, vehicle));
  const assessed = relevant
    .map(assertion => evaluateConstraints(assertion, vehicle))
    .filter(item => item.mismatches.length === 0);
  const exclusions = assessed.filter(item => item.assertion.outcome === "INCOMPATIBLE");
  const excluded = exclusions.find(item => item.missing.length === 0);
  if (excluded) return decision("INCOMPATIBLE", part, [excluded.assertion], []);
  if (exclusions.length) return decision("INSUFFICIENT_INFORMATION", part,
    exclusions.map(item => item.assertion), exclusions.flatMap(item => item.missing));

  const evaluated = assessed.filter(item => item.assertion.outcome === "COMPATIBLE");
  const exact = evaluated.find((item) => item.missing.length === 0);
  if (exact) {
    const trusted = /^(VERIFIED|CONFIRMED|HIGH|OEM)$/i.test(exact.assertion.confidence)
      && Boolean(exact.assertion.source);
    return decision(trusted ? "VERIFIED_COMPATIBLE" : "CONDITIONALLY_COMPATIBLE", part, [exact.assertion], []);
  }
  const possible = evaluated[0];
  if (possible) return decision("CONDITIONALLY_COMPATIBLE", part, [possible.assertion], possible.missing);

  // Positive fitment records are not an exhaustive exclusion list. A mismatch
  // therefore remains unknown unless a source explicitly asserts incompatibility.
  return decision("INSUFFICIENT_INFORMATION", part, relevant.filter(assertion => assertion.outcome === "COMPATIBLE"), ["applicability"]);
}

function baseRangeMatches(assertion: FitmentAssertion, vehicle: VehicleResolutionCandidate) {
  return vehicle.year === null
    || ((!assertion.yearStart || vehicle.year >= assertion.yearStart)
      && (!assertion.yearEnd || vehicle.year <= assertion.yearEnd));
}

function evaluateConstraints(assertion: FitmentAssertion, vehicle: VehicleResolutionCandidate) {
  const missing: string[] = [];
  const mismatches: string[] = [];
  if (vehicle.year === null && (assertion.yearStart !== null || assertion.yearEnd !== null)) missing.push("year");
  compare("variant", assertion.variant, vehicle.variant, missing, mismatches);
  // The unified resolver does not yet expose normalized powertrain attributes.
  for (const [field, expected] of [
    ["engine", assertion.engine],
    ["transmission", assertion.transmission],
    ["drivetrain", assertion.drivetrain],
  ] as const) if (expected) missing.push(field);
  return { assertion, missing: [...new Set(missing)], mismatches };
}

function compare(field: string, expected: string | null, actual: string | null, missing: string[], mismatches: string[]) {
  if (!expected) return;
  if (!actual) missing.push(field);
  else if (normalize(expected) !== normalize(actual)) mismatches.push(field);
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function decision(status: FitmentDecision, part: FitmentPart, assertions: FitmentAssertion[], unresolvedAttributes: string[]) {
  return {
    contractVersion: FITMENT_CONTRACT_VERSION,
    status,
    part: { id: part.id, name: part.name, partNumber: part.partNumber },
    matchedAssertionIds: assertions.map((assertion) => assertion.id),
    unresolvedAttributes: [...new Set(unresolvedAttributes)],
    evidence: assertions.filter((assertion) => assertion.source).map((assertion) => ({
      id: assertion.id,
      source: assertion.source!,
      confidence: assertion.confidence,
    })),
  };
}
