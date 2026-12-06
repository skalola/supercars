import receipt from "./commercial-benchmark-receipt.json";
import type { IntelligenceProduct } from "./contracts";

// These are the named positive, incomplete-input and exclusion checks for each shipped capability.
export const commercialReleasePolicy = {
  SERVICE: [
    "schedule remains available without asserting that a vehicle is overdue",
    "confirmed history supports elapsed-time and mileage calculations",
    "never combines the mileage from one service event with the date of another",
    "conflicting odometer readings require history confirmation and invalid intervals cannot establish due status",
  ],
  PARTS: [
    "fitment becomes verified only with a complete trusted matching assertion",
    "missing vehicle attributes produce conditional compatibility",
    "positive-record mismatch is unknown, not falsely incompatible",
    "only an explicit exclusion produces incompatible",
    "applies a catalog exclusion only to its qualified configuration",
  ],
} as const;

export function hasCommercialBenchmarkGate(product: IntelligenceProduct, run = receipt) {
  if (product === "MECHANIC" || run.version !== "commercial-domain-v2") return false;
  const measured = run.products[product];
  if (!measured || !/^[a-f0-9]{64}$/.test(measured.sourceDigest)) return false;
  const required = commercialReleasePolicy[product];
  return measured.cases.length === required.length && required.every(name =>
    measured.cases.some(result => result.name === name && result.passed && result.elapsedMs >= 0));
}
