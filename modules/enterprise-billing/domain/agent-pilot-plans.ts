export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    monthlyFeeUsd: 149,
    tokenRateCentsPerMillion: 7_737,
    model: "GPT-OSS 20B",
    features: ["One team or workflow", "Vehicle and parts inquiries", "Routine fitment checks"],
  },
  {
    id: "better",
    name: "Better",
    monthlyFeeUsd: 279,
    tokenRateCentsPerMillion: 3_888,
    model: "GPT-OSS 120B",
    features: ["Regular use across teams", "Deeper reasoning for complex cases", "Compare conflicting evidence"],
  },
  {
    id: "best",
    name: "Best",
    monthlyFeeUsd: 449,
    tokenRateCentsPerMillion: 2_628,
    model: "GPT-OSS 120B + GPT-OSS 20B verification pass",
    features: ["High-volume, multi-location use", "Integrated parts workflows", "Additional verification pass"],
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

export const agentPlanDescriptions: Record<AgentPilotPlan["id"], string> = {
  good: "For teams with a steady flow of parts inquiries.",
  better: "For teams running recurring catalog and fitment workflows.",
  best: "For teams with high-volume parts and vehicle workflows.",
};

export const agentTokenRate = (plan: AgentPilotPlan) => `$${(plan.tokenRateCentsPerMillion / 100).toFixed(2)}`;

export function enterprisePilotPath(plan: ReturnType<typeof findAgentPilotPlan>, basePath = "/developers") {
  return plan ? `${basePath}?plan=${plan.id}#enterprise-signup` : `${basePath}#enterprise-plans`;
}
