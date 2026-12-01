export const PARTS_SHADOW_RATE = {
  version: "parts-pilot-v1-draft",
  currency: "USD",
  licenseCents: 75_000,
  setupCents: 250_000,
  overageCeilingCents: 10_000,
  meters: {
    input: { included: 1_000_000, rateCents: 400, rateUnits: 1_000_000 },
    output: { included: 250_000, rateCents: 1_200, rateUnits: 1_000_000 },
    deterministic: { included: 5_000, rateCents: 3, rateUnits: 1 },
  },
} as const;

type UsageRow = {
  status: string;
  provider: string;
  providerRequests: number;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
};

export function classifyPartsShadowUsage(run: UsageRow, usageKnown: boolean) {
  const zero = { inputTokens: 0, outputTokens: 0, deterministicTurns: 0 };
  if (run.status !== "COMPLETED") return { ...zero, disposition: "WAIVED" };
  if (run.provider === "NONE" && run.providerRequests === 0) return { ...zero, deterministicTurns: 1, disposition: "DETERMINISTIC" };
  const { promptTokens, completionTokens, totalTokens } = run;
  if (!usageKnown || run.providerRequests <= 0 || !isTokenCount(promptTokens) || !isTokenCount(completionTokens)
    || !isTokenCount(totalTokens) || promptTokens + completionTokens !== totalTokens) return { ...zero, disposition: "UNKNOWN_USAGE" };
  return { ...zero, inputTokens: promptTokens, outputTokens: completionTokens, disposition: "MEASURED" };
}

function isTokenCount(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0;
}

export function partsShadowStatement(usage: { input: bigint; output: bigint; deterministic: bigint }, includeSetup = false) {
  const lines = (["input", "output", "deterministic"] as const).map((meter) => {
    const { included, rateCents, rateUnits } = PARTS_SHADOW_RATE.meters[meter];
    const overage = usage[meter] > BigInt(included) ? usage[meter] - BigInt(included) : BigInt(0);
    const divisor = BigInt(rateUnits);
    const cents = (overage * BigInt(rateCents) + divisor / BigInt(2)) / divisor;
    return { meter, included, units: usage[meter].toString(), overage: overage.toString(), cents: cents.toString() };
  });
  const overage = lines.reduce((sum, line) => sum + BigInt(line.cents), BigInt(0));
  const setup = includeSetup ? PARTS_SHADOW_RATE.setupCents : 0;
  return {
    mode: "SHADOW" as const, rateVersion: PARTS_SHADOW_RATE.version, currency: PARTS_SHADOW_RATE.currency, lines,
    overageCents: overage.toString(), licenseCents: PARTS_SHADOW_RATE.licenseCents, setupCents: setup,
    subtotalCents: (overage + BigInt(PARTS_SHADOW_RATE.licenseCents + setup)).toString(),
    overageCeilingCents: PARTS_SHADOW_RATE.overageCeilingCents,
    remainingOverageCents: (overage >= BigInt(PARTS_SHADOW_RATE.overageCeilingCents)
      ? BigInt(0) : BigInt(PARTS_SHADOW_RATE.overageCeilingCents) - overage).toString(),
    exceedsIllustrativeCeiling: overage > BigInt(PARTS_SHADOW_RATE.overageCeilingCents),
  };
}
