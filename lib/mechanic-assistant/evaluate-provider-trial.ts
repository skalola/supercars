import "server-only";
import { RecoveryAgentProviderError, selectMechanicCheck, type ProviderReservation } from "@/lib/enterprise/recovery-agent-provider";
import { capabilityAllowed } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { CONSUMER_GUIDANCE_LIMIT, getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

export function prepareMechanicProviderTrial(message: string) {
  const text = message.trim();
  if (!text || text.length > CONSUMER_GUIDANCE_LIMIT) throw new Error("Supply one bounded diagnostic observation.");
  const guidance = getConsumerGuidance(text);
  const [requiredCheck, ...otherChecks] = guidance.nextChecks ?? [];
  const candidates = otherChecks.slice(0, 3);
  const allowed = capabilityAllowed({ profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }, "ASSESS_SYMPTOM");
  return { guidance, selection: allowed && guidance.urgency !== "IMMEDIATE" && !guidance.showParts && !guidance.question && requiredCheck && candidates.length >= 2
    ? { requiredCheck, otherChecks, candidates } : null };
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
