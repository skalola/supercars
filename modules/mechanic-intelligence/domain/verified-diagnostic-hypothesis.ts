import { type DiagnosticMeasurementRequirement, verifiedDiagnosticResult } from "./mechanic-100-family";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

export function verifiedDiagnosticHypothesis(id: string, description: string, conditions: string[], supports: string, contradicts: string, sources: Mechanic100SourceId[]) {
  return {
    id, description, sources,
    supports: [verifiedDiagnosticResult(id + "-supported", supports, [...conditions, id + "-confirmed-by-applicable-test"])],
    contradicts: [verifiedDiagnosticResult(id + "-contradicted", contradicts, [...conditions, id + "-excluded-by-applicable-test"])],
  };
}

export function technicianCheck(id: string, action: string, prerequisite: string, safety: string,
  hypotheses: readonly { id: string; sources: readonly Mechanic100SourceId[] }[]) {
  return {
    id, actor: "TECHNICIAN_TEST", action, prerequisite, safety,
    distinguishes: hypotheses.map(({ id }) => id),
    sources: [...new Set(hypotheses.flatMap(({ sources }) => sources))],
  } as const;
}

export function withDiagnosticMeasurement(hypothesis: ReturnType<typeof verifiedDiagnosticHypothesis>, setup: Omit<DiagnosticMeasurementRequirement, "comparison">,
  supports: DiagnosticMeasurementRequirement["comparison"], contradicts: DiagnosticMeasurementRequirement["comparison"]) {
  return { ...hypothesis,
    supports: hypothesis.supports.map((result) => ({ ...result, measurementRequirement: { ...setup, comparison: supports } })),
    contradicts: hypothesis.contradicts.map((result) => ({ ...result, measurementRequirement: { ...setup, comparison: contradicts } })),
  };
}
