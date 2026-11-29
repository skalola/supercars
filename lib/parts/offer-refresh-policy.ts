export const COMPONENT_OFFER_TTL_MS = 12 * 60 * 60 * 1000;
export const FAILED_RETRY_TTL_MS = 5 * 60 * 1000;
export const RUNNING_LOCK_TTL_MS = 2 * 60 * 1000;

const NEGATIVE_CACHE_STATUSES = new Set([
  "FAILED",
  "API_ERROR",
  "ZERO_OFFERS",
  "SEARCH_EXHAUSTED",
  "LOW_CONFIDENCE_ONLY",
]);

export function getOfferRefreshTtlMs(status: string) {
  if (status === "RUNNING") return RUNNING_LOCK_TTL_MS;
  if (NEGATIVE_CACHE_STATUSES.has(status)) return FAILED_RETRY_TTL_MS;
  return COMPONENT_OFFER_TTL_MS;
}

export function isOfferRefreshDue(input: {
  status: string;
  lastSearchedAt: Date | string | null;
  now?: Date;
}) {
  if (!input.lastSearchedAt) return input.status !== "RUNNING";
  const now = input.now ?? new Date();
  return now.getTime() - new Date(input.lastSearchedAt).getTime() >= getOfferRefreshTtlMs(input.status);
}
