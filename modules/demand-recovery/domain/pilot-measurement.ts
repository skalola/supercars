export const PILOT_OUTCOMES = ["PURCHASED", "CANCELLED", "UNAVAILABLE", "INSTALLED", "RETURNED", "UNRESOLVED"] as const;
export type PilotOutcome = typeof PILOT_OUTCOMES[number];

export function parsePilotPeriod(value: unknown) {
  return value === "7d" ? 7 : value === "90d" ? 90 : 30;
}

export function parsePilotOutcome(input: unknown, now = new Date()) {
  if (!isRecord(input) || !PILOT_OUTCOMES.includes(input.outcome as PilotOutcome)) return null;
  const occurredAt = typeof input.occurredAt === "string" ? new Date(input.occurredAt) : now;
  if (!Number.isFinite(occurredAt.getTime()) || occurredAt > now) return null;
  const evidenceReference = boundedText(input.evidenceReference, 160);
  if (evidenceReference === undefined) return null;
  const revenueMinor = input.revenueMinor === undefined || input.revenueMinor === null ? null : Number(input.revenueMinor);
  if (revenueMinor !== null && (!Number.isInteger(revenueMinor) || revenueMinor < 0 || revenueMinor > 2_000_000_000)) return null;
  const currency = boundedText(input.currency, 3);
  if (currency === undefined || (revenueMinor !== null && (!currency || !/^[A-Za-z]{3}$/.test(currency)))) return null;
  if (input.outcome !== "PURCHASED" && revenueMinor !== null) return null;
  return { outcome: input.outcome as PilotOutcome, occurredAt, evidenceReference, revenueMinor, currency: currency?.toUpperCase() ?? null };
}

function boundedText(value: unknown, max: number) {
  if (value === undefined || value === null || value === "") return null;
  return typeof value === "string" && value.trim().length <= max ? value.trim() : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
