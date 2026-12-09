export const sharedIntelligenceFeatures = [
  "Parts discovery and fitment",
  "Maintenance and service intelligence",
  "Repair scope and job baskets",
  "Factory and modified configurations",
  "Evidence-based reasoning and qualified reuse",
] as const;

export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    monthlyFeeUsd: 149,
    tokenRateCentsPerMillion: 7_737,
    model: "GPT-OSS 20B",
    description: "Lowest monthly base.",
  },
  {
    id: "better",
    name: "Better",
    monthlyFeeUsd: 279,
    tokenRateCentsPerMillion: 3_888,
    model: "GPT-OSS 120B",
    description: "Lower rate for metered tokens.",
  },
  {
    id: "best",
    name: "Best",
    monthlyFeeUsd: 449,
    tokenRateCentsPerMillion: 2_628,
    model: "GPT-OSS 120B + GPT-OSS 20B verification pass",
    description: "Lowest rate for metered tokens.",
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
