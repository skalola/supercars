import { capabilityAllowed, type AgentIntent } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { recoveryToolRegistry, validRecoveryToolPlan, type RecoveryAgentTool } from "./agent-interpretation";

const recoveryGrants = Object.values(recoveryToolRegistry).map((tool) => tool.capability);
const adviserGrants = ["FIND_PART", "CHECK_FITMENT", "CHECK_STOCK", "PREPARE_DRAFT"] as const;

export function retailerAdviserAllows(capability: typeof adviserGrants[number], intent: AgentIntent) {
  return capabilityAllowed({ profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER, intent, grants: adviserGrants }, capability);
}

/** The model proposes tools, while the authenticated parts workflow fixes the profile and grants. */
export function retailerRecoveryAllows(toolPlan: readonly RecoveryAgentTool[], intent: AgentIntent) {
  const context = { profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER, intent, grants: recoveryGrants };
  return validRecoveryToolPlan(toolPlan) && toolPlan.every((tool) => capabilityAllowed(context, recoveryToolRegistry[tool].capability));
}
