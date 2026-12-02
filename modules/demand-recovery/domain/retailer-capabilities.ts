import { capabilityAllowed, type AgentIntent } from "@/modules/intelligence-orchestration/domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES, type MechanicCapability } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import type { RecoveryAgentTool } from "./agent-interpretation";

const recoveryTools = {
  RESOLVE_VEHICLE: "RESOLVE_VEHICLE",
  CHECK_APPLICATION: "CHECK_FITMENT",
  CHECK_INVENTORY: "CHECK_STOCK",
} as const satisfies Record<RecoveryAgentTool, MechanicCapability>;

const recoveryGrants = Object.values(recoveryTools);
const adviserGrants = ["FIND_PART", "CHECK_FITMENT", "CHECK_STOCK", "PREPARE_DRAFT"] as const;

export function retailerAdviserAllows(capability: typeof adviserGrants[number], intent: AgentIntent) {
  return capabilityAllowed({ profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER, intent, grants: adviserGrants }, capability);
}

/** The model proposes tools, while the authenticated parts workflow fixes the profile and grants. */
export function retailerRecoveryAllows(toolPlan: readonly RecoveryAgentTool[], intent: AgentIntent) {
  const context = { profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER, intent, grants: recoveryGrants };
  return toolPlan.length > 0 && toolPlan.every((tool) => Object.hasOwn(recoveryTools, tool) && capabilityAllowed(context, recoveryTools[tool]));
}
