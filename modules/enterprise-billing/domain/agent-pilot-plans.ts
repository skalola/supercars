export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    monthlyFeeUsd: 20,
    tokenRateCentsPerMillion: 8_253,
    model: "GPT-OSS 20B",
    description: "Light use for one workflow, such as routine vehicle and parts inquiries.",
  },
  {
    id: "better",
    name: "Better",
    monthlyFeeUsd: 25,
    tokenRateCentsPerMillion: 4_142,
    model: "GPT-OSS 120B",
    description: "Regular use across teams, with more capacity for evidence-heavy inquiries.",
  },
  {
    id: "best",
    name: "Best",
    monthlyFeeUsd: 125,
    tokenRateCentsPerMillion: 2_736,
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
