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

export function enterprisePilotPath(plan: ReturnType<typeof findAgentPilotPlan>, basePath = "/developers") {
  return plan ? `${basePath}?plan=${plan.id}#enterprise-signup` : `${basePath}#enterprise-plans`;
}
