import { pressureBalance } from "./pressure-balance";
import { spatialPressure } from "./spatial-pressure";
import { commandEvidenceComparison } from "./command-evidence-comparison";
import { coupledChangeComparison, traceOriginComparison } from "./comparison-evidence";
import { hydraulicDiagnosticComparison } from "./hydraulic-diagnostic-comparison";
import { matchedDiagnosticComparison } from "./matched-diagnostic-comparison";
import { substitutionComparison } from "./substitution-comparison";
import type { ConsumerGuidance } from "./consumer-guidance";

const comparisons = {
  PRESSURE_BALANCE: pressureBalance,
  SPATIAL_PRESSURE: spatialPressure,
  SUBSTITUTION: substitutionComparison,
  HYDRAULIC_RESPONSE: hydraulicDiagnosticComparison,
  COMMAND_FEEDBACK: commandEvidenceComparison,
  COUPLED_CHANGES: coupledChangeComparison,
  OBSERVED_ORIGIN: traceOriginComparison,
  MATCHED_CONDITIONS: matchedDiagnosticComparison,
};

/** Only a single applicable comparison can supply a bounded diagnostic finding. */
export function diagnosticComparison(turns: readonly string[]): ConsumerGuidance | undefined {
  if (!turns.length || turns.length > 8 || turns.join(" ").length > 1800 ||
      !turns.at(-1)?.includes("?") || /\b(?:torque|part number|safe to|can I drive|how (?:do|can) I (?:repair|replace|remove)|new topic|different vehicle)\b/i.test(turns.join(" "))) return;
  let guidance: ConsumerGuidance | undefined;
  for (const [method, compare] of Object.entries(comparisons)) {
    const finding = compare(turns);
    if (!finding) continue;
    if (guidance) return;
    guidance = { urgency: "UNDETERMINED", sources: [], ...finding, diagnosticComparison: method };
  }
  return guidance;
}
