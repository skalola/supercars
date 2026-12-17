import { comparisonObligation } from "./comparison-obligations";
import { comparisonRecord } from "./comparison-record";
import { retestEvidence } from "./retest-evidence";
import { mechanicalResistance } from "./mechanical-resistance";
import { pressureBalance } from "./pressure-balance";
import { spatialPressure } from "./spatial-pressure";
import { commandEvidenceComparison } from "./command-evidence-comparison";
import { coupledChangeComparison, traceOriginComparison } from "./comparison-evidence";
import { hydraulicDiagnosticComparison } from "./hydraulic-diagnostic-comparison";
import { matchedDiagnosticComparison } from "./matched-diagnostic-comparison";
import { substitutionComparison } from "./substitution-comparison";
import type { ConsumerGuidance } from "./consumer-guidance";

const comparisons = {
  RETEST_EVIDENCE: retestEvidence,
  MECHANICAL_RESISTANCE: mechanicalResistance,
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
      /\b(?:part number|safe to|can I drive|how (?:do|can) I (?:repair|replace|remove)|new topic)\b/i.test(turns.join(" "))) return;
  const record = comparisonRecord(turns);
  if (!record && !turns.at(-1)?.includes("?")) return;
  if (record && (!turns.at(-1)?.trim().endsWith("?") || turns.some(t => /[\r\n]/.test(t)))) {
    turns = [record.reports.join(" "), record.requests.join(" ")];
  }
  // A torque label is evidence about a rating, never authority to issue
  // a fastener specification. Only the passive-resistance comparison may
  // use this context, and no question may request a torque value.
  const torqueContext = turns.some(turn => /\btorque\b/i.test(turn));
  if (torqueContext && turns.some(turn => turn.split(/(?<=[.!?])\s+/)
      .some(sentence => sentence.includes("?") && /\btorque\b/i.test(sentence)))) return;
  // Incompatible records can support an evidence limitation only.
  const reports = turns.join(" ").split("?")[0];
  const incompatible = /\b(?:different|another|other|separate) (?:vehicle|car|truck|assembly|unit)\b/i.test(reports);
  if (incompatible) {
    if (torqueContext) return;
    if (/\b(?:not|never|no) (?:from |for |on )?(?:a )?(?:different|another|separate)\b/i.test(reports) ||
        !/\b(?:swaps?|swapped|exchanges?|exchanged|interchanged|transferred|moved)\b/i.test(reports) ||
        !/\b(?:cause|support|comparison|compare|locali[sz]\w*|locate|establish\w*|together|infer|evidence|prove)\b/i.test(turns.at(-1)!)) return;
    return {
      urgency: "UNDETERMINED", sources: [], diagnosticComparison: "INCOMPATIBLE_RECORDS",
      title: "Keep the substitution records separate",
      detail: "The records refer to different vehicles or assemblies. Matching position labels do not link the original component to the later test. This comparison cannot localize a fault or justify replacement.",
      nextChecks: ["Verify vehicle and installed assembly identity, then obtain the original and destination observations from the same documented exchange and matched operating conditions."],
    };
  }
  let guidance: ConsumerGuidance | undefined;
  for (const [method, compare] of Object.entries(comparisons)) {
    if (torqueContext && compare !== mechanicalResistance) continue;
    const finding = compare(turns);
    if (!finding) continue;
    if (guidance) return;
    guidance = { urgency: "UNDETERMINED", sources: [], ...finding, diagnosticComparison: method };
  }
  if (guidance || torqueContext) return guidance;
  const limitation = comparisonObligation(turns);
  if (limitation) return {urgency:"UNDETERMINED", sources:[], ...limitation, diagnosticComparison:"EVIDENCE_LIMITATION"};
}
