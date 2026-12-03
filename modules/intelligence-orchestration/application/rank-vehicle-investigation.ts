import { advanceDiagnosticInvestigation, type DiagnosticInvestigation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { DiagnosticVehicleIdentity } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { capabilityAllowed, type AgentCapabilityContext } from "../domain/agent-capability-policy";

type InvestigationRankingInput = Omit<Parameters<typeof rankDiagnosticHypotheses>[0], "safety"> & {
  observations: readonly string[];
  identity?: DiagnosticVehicleIdentity;
};

/** Findings and configuration come from server-validated case state, never from model proposals. */
export function rankVehicleInvestigation(input: InvestigationRankingInput, context: AgentCapabilityContext) {
  if (!capabilityAllowed(context, "ASSESS_SYMPTOM")) return { status: "NOT_AUTHORIZED", candidates: [] } as const;

  let investigation: DiagnosticInvestigation | undefined;
  for (const observation of input.observations) {
    investigation = advanceDiagnosticInvestigation(observation, input.identity ?? {}, investigation);
  }
  if (!investigation) return { status: "MISSING_OBSERVATION", candidates: [] } as const;
  return rankDiagnosticHypotheses({ ...input, safety: investigation.guidance.urgency });
}
