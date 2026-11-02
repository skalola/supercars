type Environment = Record<string, string | undefined>;

export const BACKGROUND_JOB_LIMITS = {
  meetReminderBatchSize: { default: 50, max: 100 },
  meetReminderBatches: { default: 2, max: 4 },
  supplierPartRefresh: { default: 10, max: 20 },
  supplierDiscoveryQueries: { default: 5, max: 10 },
} as const;

export function getMeetLifecycleBudget(environment: Environment = process.env) {
  return {
    batchSize: boundedInteger(
      environment.MEET_LIFECYCLE_BATCH_SIZE,
      BACKGROUND_JOB_LIMITS.meetReminderBatchSize.default,
      BACKGROUND_JOB_LIMITS.meetReminderBatchSize.max,
    ),
    maxBatches: boundedInteger(
      environment.MEET_LIFECYCLE_MAX_BATCHES,
      BACKGROUND_JOB_LIMITS.meetReminderBatches.default,
      BACKGROUND_JOB_LIMITS.meetReminderBatches.max,
    ),
  };
}

export function isSupplierOfferRefreshEnabled(environment: Environment = process.env) {
  return environment.PART_OFFER_CRON_ENABLED?.trim().toLowerCase() === "true";
}

export function getSupplierOfferRefreshBudget(environment: Environment = process.env) {
  return {
    partLimit: boundedInteger(
      environment.PART_OFFER_CRON_PART_LIMIT,
      BACKGROUND_JOB_LIMITS.supplierPartRefresh.default,
      BACKGROUND_JOB_LIMITS.supplierPartRefresh.max,
    ),
    discoveryQueries: boundedInteger(
      environment.PART_OFFER_CRON_DISCOVERY_QUERIES,
      BACKGROUND_JOB_LIMITS.supplierDiscoveryQueries.default,
      BACKGROUND_JOB_LIMITS.supplierDiscoveryQueries.max,
    ),
  };
}

function boundedInteger(rawValue: string | undefined, fallback: number, maximum: number) {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(1, Math.floor(parsed)));
}
