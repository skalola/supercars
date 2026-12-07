export const agentPilotPlans = [
  {
    id: "good",
    name: "Good",
    priceUsd: 99,
    monthlyTokens: 2_000_000,
    model: "GPT-OSS 20B",
    description: "Routine parts inquiries and fitment checks for a team starting with one workflow.",
  },
  {
    id: "better",
    name: "Better",
    priceUsd: 349,
    monthlyTokens: 10_000_000,
    model: "GPT-OSS 120B",
    description: "Deeper reasoning for cases with more vehicle context or conflicting evidence.",
  },
  {
    id: "best",
    name: "Best",
    priceUsd: 999,
    monthlyTokens: 40_000_000,
    model: "GPT-OSS 120B + GPT-OSS 20B verification pass",
    description: "Multi-step review and a higher allowance for teams bringing the agent into their systems.",
  },
] as const;

export function findAgentPilotPlan(id: unknown) {
  return agentPilotPlans.find((plan) => plan.id === id);
}
