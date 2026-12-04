import { verifiedDiagnosticResult } from "./mechanic-100-family";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

export function verifiedDiagnosticHypothesis(id: string, description: string, conditions: string[], supports: string, contradicts: string, sources: Mechanic100SourceId[]) {
  return {
    id, description, sources,
    supports: [verifiedDiagnosticResult(id + "-supported", supports, [...conditions, id + "-confirmed-by-applicable-test"])],
    contradicts: [verifiedDiagnosticResult(id + "-contradicted", contradicts, [...conditions, id + "-excluded-by-applicable-test"])],
  };
}

export function technicianCheck(id: string, action: string, prerequisite: string, safety: string,
  hypotheses: ReturnType<typeof verifiedDiagnosticHypothesis>[]) {
  return {
    id, actor: "TECHNICIAN_TEST", action, prerequisite, safety,
    distinguishes: hypotheses.map(({ id }) => id),
    sources: [...new Set(hypotheses.flatMap(({ sources }) => sources))],
  } as const;
}
