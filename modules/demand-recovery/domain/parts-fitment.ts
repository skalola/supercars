export type SolutionVehicle = { make?: string; model?: string; year?: number; vehicleVariant?: string; engine?: string; transmission?: string };
export type FitmentStatus = "SUPPORTED" | "CONDITIONAL" | "INCOMPATIBLE" | "CONFLICTING" | "UNKNOWN";
type FitmentApplication = Record<string, unknown>;

export function same(left: unknown, right: unknown) {
  return typeof left === "string" && typeof right === "string" && left.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === right.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function hasStructuredFitment(row: FitmentApplication) {
  return Boolean(row.fitmentDecision || row.requiredVariant || row.requiredEngine || row.requiredTransmission);
}

export function evaluateSolutionFitment(rows: readonly FitmentApplication[], vehicle: SolutionVehicle, configuration?: string) {
  const { year } = vehicle;
  if (!vehicle.make || !vehicle.model || !year) return { status: "UNKNOWN" as FitmentStatus, conditions: [], evidence: [] };
  const applicable = rows.filter((item) => same(item.make, vehicle.make) && same(item.model, vehicle.model)
    && (typeof item.yearStart !== "number" || year >= item.yearStart)
    && (typeof item.yearEnd !== "number" || year <= item.yearEnd));
  const qualified = applicable.map((item) => {
    const missing: string[] = [];
    const required = [
      [item.requiredVariant, vehicle.vehicleVariant, "trim"],
      [item.requiredConfiguration, configuration, "configuration"],
      [item.requiredEngine, vehicle.engine, "engine"],
      [item.requiredTransmission, vehicle.transmission, "transmission"],
    ] as const;
    for (const [expected, actual, label] of required) {
      if (typeof expected !== "string" || !expected.trim()) continue;
      if (actual && !same(expected, actual)) return { item, missing, mismatch: true };
      if (!actual) missing.push(label === "configuration" ? expected : `${label}: ${expected}`);
    }
    return { item, missing, mismatch: false };
  }).filter(({ mismatch }) => !mismatch);
  const positive = qualified.filter(({ item, missing }) => item.fitmentDecision !== "EXCLUDED" && !missing.length);
  const negative = qualified.filter(({ item, missing }) => item.fitmentDecision === "EXCLUDED" && !missing.length);
  const conditional = qualified.filter(({ missing }) => missing.length);
  const status: FitmentStatus = positive.length && negative.length ? "CONFLICTING"
    : negative.length ? "INCOMPATIBLE" : positive.length && !conditional.some(({ item }) => item.fitmentDecision === "EXCLUDED") ? "SUPPORTED"
    : conditional.length ? "CONDITIONAL" : "UNKNOWN";
  const evidence = [...new Set((status === "SUPPORTED" ? positive : qualified).map(({ item }) => item.evidenceReference).filter((value): value is string => typeof value === "string"))];
  return { status, conditions: [...new Set(conditional.flatMap(({ missing }) => missing))], evidence };
}

