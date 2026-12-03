import { replayDiagnosticInvestigation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { DiagnosticVehicleIdentity } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { attachReviewedMeasurementLimits, type UnresolvedDiagnosticFinding } from "@/modules/mechanic-intelligence/domain/reviewed-measurement-limits";
import { capabilityAllowed, type AgentCapabilityContext } from "../domain/agent-capability-policy";

type RankingInput = Parameters<typeof rankDiagnosticHypotheses>[0];
type InvestigationRankingInput = Omit<RankingInput, "safety" | "findings"> & {
  observations: readonly string[];
  identity?: DiagnosticVehicleIdentity;
} & (
  | { findings: RankingInput["findings"]; reviewedLimits?: never }
  | {
    findings: readonly UnresolvedDiagnosticFinding[];
    reviewedLimits: {
      bundles: Parameters<typeof attachReviewedMeasurementLimits>[2];
      scope: Omit<Parameters<typeof attachReviewedMeasurementLimits>[3], "profile">;
    };
  }
);

/** Findings and configuration come from server-validated case state, never from model proposals. */
export function rankVehicleInvestigation(input: InvestigationRankingInput, context: AgentCapabilityContext) {
  if (!capabilityAllowed(context, "ASSESS_SYMPTOM")) return { status: "NOT_AUTHORIZED", candidates: [] } as const;

  const investigation = replayDiagnosticInvestigation(input.observations, input.identity ?? {});
  if (!investigation) return { status: "MISSING_OBSERVATION", candidates: [] } as const;
  const safety = investigation.state.safety;
  if (safety === "IMMEDIATE") return rankDiagnosticHypotheses({ ...input, findings: [], safety });
  const findings = input.reviewedLimits ? attachReviewedMeasurementLimits(
    input.familyId, input.findings, input.reviewedLimits.bundles, { ...input.reviewedLimits.scope, profile: context.profile },
  ) : input.findings;
  return rankDiagnosticHypotheses({ ...input, findings, safety });
}
