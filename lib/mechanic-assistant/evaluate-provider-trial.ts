import "server-only";
import { interpretMechanicObservations, RecoveryAgentProviderError, selectMechanicCheck, type ProviderReservation } from "@/lib/enterprise/recovery-agent-provider";
import { capabilityAllowed } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { applyVehicleReasoning, prepareVehicleReasoning } from "@/modules/intelligence-orchestration/application/reason-about-vehicle";
import { parseEngineeringApprovals } from "@/modules/mechanic-intelligence/application/engineering-approval";
import type { FactoryDiagnosticConfiguration } from "@/modules/mechanic-intelligence/domain/factory-diagnostic-configuration";

const context = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;

export const MECHANIC_EVIDENCE_ARMS = ["BASELINE", "CANDIDATE"] as const;
export type MechanicEvidenceArm = (typeof MECHANIC_EVIDENCE_ARMS)[number];

export function prepareMechanicProviderTrial(message: string) {
  const text = message.trim();
  if (!text || text.length > CONSUMER_GUIDANCE_LIMIT) throw new Error("Supply one bounded diagnostic observation.");
  const guidance = getConsumerGuidance(text);
  const [requiredCheck, ...otherChecks] = guidance.nextChecks ?? [];
  const candidates = otherChecks.slice(0, 3);
  const allowed = capabilityAllowed(context, "ASSESS_SYMPTOM");
  return { guidance, selection: allowed && guidance.urgency !== "IMMEDIATE" && !guidance.showParts && !guidance.question && requiredCheck && candidates.length >= 2
    ? { requiredCheck, otherChecks, candidates } : null };
}

export function prepareMechanicReasoningTrial(observations: readonly string[], evidenceArm?: MechanicEvidenceArm) {
  if (evidenceArm === "BASELINE") return prepareVehicleReasoning(observations, context);
  const rawApprovals = process.env.MECHANIC_ENGINEERING_APPROVALS_JSON;
  let approvals: ReturnType<typeof parseEngineeringApprovals> = [];
  if (rawApprovals) {
    try { approvals = parseEngineeringApprovals(rawApprovals); }
    catch { return prepareVehicleReasoning(observations, context); }
  }
  return prepareVehicleReasoning(observations, context, approvals);
}

/** The caller owns reservation settlement. */
export async function evaluateMechanicReasoningTrial(trial: ReturnType<typeof prepareMechanicReasoningTrial>, execution: ProviderReservation,
  controlledComparison = false, retrieval?: { configuration?: FactoryDiagnosticConfiguration }) {
  const { guidance, input } = trial;
  if (!input) return { guidance, decision: "DETERMINISTIC" as const, usage: undefined, issue: undefined, retryAt: undefined };
  try {
    const { proposal, usage } = await interpretMechanicObservations(input, execution, controlledComparison);
    const resolved = applyVehicleReasoning(guidance, proposal, retrieval ? input.observations : undefined, retrieval?.configuration);
    return resolved
      ? { guidance: resolved, decision: resolved === guidance ? "DETERMINISTIC" as const : "REASONED" as const, usage, issue: undefined, retryAt: undefined }
      : { guidance, decision: "FALLBACK" as const, usage, issue: "PROVIDER_OUTPUT_INVALID", retryAt: undefined };
  } catch (error) {
    if (!(error instanceof RecoveryAgentProviderError)) throw error;
    return { guidance, decision: "FALLBACK" as const, usage: error.usage, issue: error.code, retryAt: error.retryAt };
  }
}

/** The caller owns reservation settlement. */
export async function evaluateMechanicProviderTrial(trial: ReturnType<typeof prepareMechanicProviderTrial>, execution: ProviderReservation) {
  const { guidance, selection } = trial;
  if (!selection) return { guidance, decision: "DETERMINISTIC" as const, usage: undefined, issue: undefined, retryAt: undefined };
  const { requiredCheck, otherChecks, candidates } = selection;
  try {
    const { index, usage } = await selectMechanicCheck(candidates, execution);
    const nextChecks = [requiredCheck, candidates[index], ...otherChecks.filter((_, position) => position !== index)];
    return { guidance: { ...guidance, nextChecks }, decision: "ORDERED" as const, usage, issue: undefined, retryAt: undefined };
  } catch (error) {
    if (!(error instanceof RecoveryAgentProviderError)) throw error;
    return { guidance, decision: "FALLBACK" as const, usage: error.usage, issue: error.code, retryAt: error.retryAt };
  }
}
