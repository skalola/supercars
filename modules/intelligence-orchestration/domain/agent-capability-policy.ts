import type { MechanicAssistantProfile, MechanicCapability } from "@/modules/mechanic-intelligence/domain/assistant-profiles";

const capabilitiesByIntent = {
  EDUCATION: ["EXPLAIN_MECHANICS", "RESOLVE_VEHICLE"],
  DIAGNOSIS: ["EXPLAIN_MECHANICS", "ASSESS_SYMPTOM", "RESOLVE_VEHICLE", "CHECK_RECALL", "REVIEW_SERVICE_HISTORY"],
  MAINTENANCE: ["EXPLAIN_MECHANICS", "RESOLVE_VEHICLE", "EVALUATE_MAINTENANCE", "REVIEW_SERVICE_HISTORY"],
  FITMENT: ["RESOLVE_VEHICLE", "CHECK_FITMENT", "FIND_PART"],
  SHOPPING: ["RESOLVE_VEHICLE", "CHECK_FITMENT", "FIND_PART", "CHECK_STOCK"],
  STOCK: ["CHECK_STOCK"],
  CATALOG_REVIEW: ["RESOLVE_VEHICLE", "CHECK_FITMENT", "REVIEW_CATALOG"],
  DRAFT: ["RESOLVE_VEHICLE", "CHECK_FITMENT", "FIND_PART", "CHECK_STOCK", "PREPARE_DRAFT"],
} as const satisfies Record<string, readonly MechanicCapability[]>;

export type AgentIntent = keyof typeof capabilitiesByIntent;
export type AgentCapabilityContext = { profile: MechanicAssistantProfile; intent: AgentIntent; grants: readonly MechanicCapability[] };

/** Context is assembled by the authenticated handler from its implemented grants. */
export function permittedCapabilities({ profile, intent, grants }: AgentCapabilityContext): MechanicCapability[] {
  if (!Object.hasOwn(capabilitiesByIntent, intent) || !Array.isArray(profile?.capabilities)) return [];
  const forIntent: readonly MechanicCapability[] = capabilitiesByIntent[intent];
  return profile.capabilities.filter((capability) => forIntent.includes(capability) && grants.includes(capability));
}

export function capabilityAllowed(context: AgentCapabilityContext, capability: MechanicCapability) {
  return permittedCapabilities(context).includes(capability);
}

export function isDiagnosticObjective(text: string) {
  const explicitDiagnostic = /\b(?:diagnos(?:e|is|ing)|troubleshoot|what(?:'s| is| could be) (?:causing|wrong)|why (?:is|does|won't|did|do|would)\s+(?:(?:my|the|this)\s+)?(?:car|engine|truck|vehicle|transmission|dashboard|brakes?)\b|what does\b[^.!?]{0,64}\b(?:code|[PBCU][0-3][0-9A-F]{3})\b[^.!?]{0,40}\bmean)\b/i;
  const standaloneSymptom = /^(?:(?:my|the|this)\s+)?(?:car|engine|truck|vehicle|transmission|brakes?)\s+(?:(?:is|are)\s+)?(?:shak(?:es|ing)|runs rough|stalls?|overheat\w*|misfir\w*|slips?|grind\w*|won['’]t (?:start|shift|engage))\b/i;
  return explicitDiagnostic.test(text) || standaloneSymptom.test(text);
}

export function vehicleRequirement(capability: MechanicCapability) {
  const applicable: readonly MechanicCapability[] = ["CHECK_RECALL", "EVALUATE_MAINTENANCE", "CHECK_FITMENT", "FIND_PART", "REVIEW_SERVICE_HISTORY", "PREPARE_DRAFT"];
  return applicable.includes(capability) ? "APPLICABILITY_REQUIRED" : "OPTIONAL";
}
