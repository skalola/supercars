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

export type PartsUsage = { input: bigint; output: bigint; deterministic: bigint };
export type PartsRate = {
  version: string;
  currency: "USD";
  licenseCents: number;
  setupCents: number;
  overageCeilingCents: number;
  meters: Record<keyof PartsUsage, { included: number; rateCents: number; rateUnits: number }>;
};

export function pricePartsUsage(usage: PartsUsage, rate: PartsRate, includeSetup = false) {
  const lines = (["input", "output", "deterministic"] as const).map((meter) => {
    const { included, rateCents, rateUnits } = rate.meters[meter];
    const overage = usage[meter] > BigInt(included) ? usage[meter] - BigInt(included) : BigInt(0);
    const divisor = BigInt(rateUnits);
    const cents = (overage * BigInt(rateCents) + divisor / BigInt(2)) / divisor;
    return { meter, included, units: usage[meter].toString(), overage: overage.toString(), cents: cents.toString() };
  });
  const overage = lines.reduce((sum, line) => sum + BigInt(line.cents), BigInt(0));
  const setup = includeSetup ? rate.setupCents : 0;
  return {
    rateVersion: rate.version, currency: rate.currency, lines,
    overageCents: overage.toString(), licenseCents: rate.licenseCents, setupCents: setup,
    subtotalCents: (overage + BigInt(rate.licenseCents) + BigInt(setup)).toString(),
    overageCeilingCents: rate.overageCeilingCents,
    remainingOverageCents: (overage >= BigInt(rate.overageCeilingCents)
      ? BigInt(0) : BigInt(rate.overageCeilingCents) - overage).toString(),
    exceedsOverageCeiling: overage > BigInt(rate.overageCeilingCents),
  };
}

export function partsShadowStatement(usage: PartsUsage, includeSetup = false) {
  const { exceedsOverageCeiling, ...statement } = pricePartsUsage(usage, PARTS_SHADOW_RATE, includeSetup);
  return { mode: "SHADOW" as const, ...statement, exceedsIllustrativeCeiling: exceedsOverageCeiling };
}
