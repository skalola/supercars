import type { PartnerExperienceSlug } from "@/modules/enterprise/domain/partner-experiences";
export const sharedIntelligenceFeatures = [
  "Vehicle configuration intelligence",
  "Factory and modified vehicles",
  "Maintenance and service intelligence",
  "Repair-job intelligence",
  "Parts fitment and compatibility",
  "Parts and consumables recommendations",
  "Verified automotive knowledge",
  "Evidence-backed recommendations",
] as const;

export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    monthlyFeeUsd: 149,
    tokenRateCentsPerMillion: 7_737,
    description: "For individual professionals and developers.",
  },
  {
    id: "better",
    name: "Better",
    monthlyFeeUsd: 279,
    tokenRateCentsPerMillion: 3_888,
    description: "For repair shops, retailers, and teams.",
  },
  {
    id: "best",
    name: "Best",
    monthlyFeeUsd: 449,
    tokenRateCentsPerMillion: 2_628,
    description: "For higher-volume automotive operations.",
  },
] as const;

export function findAgentPilotPlan(id: unknown) {
  return agentPilotPlans.find((plan) => plan.id === id);
}

export type AgentPilotPlan = (typeof agentPilotPlans)[number];

export const freeAssistantHref = "https://supercardash.com/mechanic";

export function agentBillingPath(plan?: AgentPilotPlan) {
  return plan ? `/developers/billing?plan=${plan.id}#plans` : "/developers/billing";
}

export const agentCheckoutIntentCookie = "supercardash-agent-checkout";

export function agentCheckoutPath(plan: AgentPilotPlan) {
  return `/developers/checkout?plan=${plan.id}`;
}

export const agentTokenRate = (plan: AgentPilotPlan) => `$${(plan.tokenRateCentsPerMillion / 100).toFixed(2)}`;

export function enterprisePilotPath(plan: ReturnType<typeof findAgentPilotPlan>, basePath = "/developers/pricing", partner?: PartnerExperienceSlug) {
  const params = new URLSearchParams();
  if (plan) params.set("plan", plan.id);
  if (partner) params.set("partner", partner);
  return `${basePath}${params.size ? "?" + params : ""}#${plan ? "enterprise-signup" : "enterprise-plans"}`;
}
