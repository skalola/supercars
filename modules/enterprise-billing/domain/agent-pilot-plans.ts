export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    annualPriceUsd: 25_000,
    monthlyTokens: 25_000_000,
    model: "GPT-OSS 20B",
    description: "Light use for one workflow, such as routine vehicle and parts inquiries.",
  },
  {
    id: "better",
    name: "Better",
    annualPriceUsd: 50_000,
    monthlyTokens: 100_000_000,
    model: "GPT-OSS 120B",
    description: "Regular use across teams, with more capacity for evidence-heavy inquiries.",
  },
  {
    id: "best",
    name: "Best",
    annualPriceUsd: 100_000,
    monthlyTokens: 300_000_000,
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
