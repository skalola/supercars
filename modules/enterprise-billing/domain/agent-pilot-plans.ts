export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    monthlyFeeUsd: 500,
    tokenRateCentsPerMillion: 6_333,
    model: "GPT-OSS 20B",
    description: "Light use for one workflow, such as routine vehicle and parts inquiries.",
  },
  {
    id: "better",
    name: "Better",
    monthlyFeeUsd: 1_000,
    tokenRateCentsPerMillion: 3_167,
    model: "GPT-OSS 120B",
    description: "Regular use across teams, with more capacity for evidence-heavy inquiries.",
  },
  {
    id: "best",
    name: "Best",
    monthlyFeeUsd: 2_000,
    tokenRateCentsPerMillion: 2_111,
    model: "GPT-OSS 120B + GPT-OSS 20B verification pass",
    description: "High-volume use across locations or integrated workflows.",
  },
] as const;

export function findAgentPilotPlan(id: unknown) {
  return agentPilotPlans.find((plan) => plan.id === id);
}

export function enterprisePilotPath(plan: ReturnType<typeof findAgentPilotPlan>, basePath = "/developers") {
  return plan ? `${basePath}?plan=${plan.id}#enterprise-signup` : `${basePath}#enterprise-plans`;
}
