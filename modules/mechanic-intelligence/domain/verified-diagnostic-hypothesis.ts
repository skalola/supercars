import { verifiedDiagnosticResult } from "./mechanic-100-family";
import type { Mechanic100SourceId } from "./mechanic-100-sources";

export function verifiedDiagnosticHypothesis(id: string, description: string, conditions: string[], supports: string, contradicts: string, sources: Mechanic100SourceId[]) {
  return {
    id, description, sources,
    supports: [verifiedDiagnosticResult(id + "-supported", supports, [...conditions, id + "-confirmed-by-applicable-test"])],
    contradicts: [verifiedDiagnosticResult(id + "-contradicted", contradicts, [...conditions, id + "-excluded-by-applicable-test"])],
  };
}
