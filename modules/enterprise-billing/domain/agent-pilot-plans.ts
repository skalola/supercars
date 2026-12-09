const partsFinderFeatures = ["Parts Finder"] as const;
const maintenanceAndServiceFeatures = [...partsFinderFeatures, "Maintenance & Service Intelligence"] as const;

export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    monthlyFeeUsd: 149,
    tokenRateCentsPerMillion: 7_737,
    model: "GPT-OSS 20B",
    features: partsFinderFeatures,
    description: "Find compatible parts using vehicle and catalog data.",
  },
  {
    id: "better",
    name: "Better",
    monthlyFeeUsd: 279,
    tokenRateCentsPerMillion: 3_888,
    model: "GPT-OSS 120B",
    features: maintenanceAndServiceFeatures,
    description: "Use vehicle history to plan maintenance and service.",
  },
  {
    id: "best",
    name: "Best",
    monthlyFeeUsd: 449,
    tokenRateCentsPerMillion: 2_628,
    model: "GPT-OSS 120B + GPT-OSS 20B verification pass",
    features: [...maintenanceAndServiceFeatures, "Repair Intelligence"],
    description: "Turn a confirmed repair objective into a job plan and parts list.",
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

export function enterprisePilotPath(plan: ReturnType<typeof findAgentPilotPlan>, basePath = "/developers") {
  return plan ? `${basePath}?plan=${plan.id}#enterprise-signup` : `${basePath}#enterprise-plans`;
}
