import assert from "node:assert/strict";
import test from "node:test";
import {
  getMeetLifecycleBudget,
  getSupplierOfferRefreshBudget,
  isSupplierOfferRefreshEnabled,
} from "../lib/operations/background-job-policy";

test("scheduled supplier refresh fails closed unless explicitly enabled", () => {
  assert.equal(isSupplierOfferRefreshEnabled({}), false);
  assert.equal(isSupplierOfferRefreshEnabled({ PART_OFFER_CRON_ENABLED: "false" }), false);
  assert.equal(isSupplierOfferRefreshEnabled({ PART_OFFER_CRON_ENABLED: "TRUE" }), true);
});

test("supplier refresh budgets use conservative defaults and hard maximums", () => {
  assert.deepEqual(getSupplierOfferRefreshBudget({}), { partLimit: 10, discoveryQueries: 5 });
  assert.deepEqual(
    getSupplierOfferRefreshBudget({
      PART_OFFER_CRON_PART_LIMIT: "500",
      PART_OFFER_CRON_DISCOVERY_QUERIES: "500",
    }),
    { partLimit: 20, discoveryQueries: 10 },
  );
});

test("meet lifecycle budgets cannot create unbounded reminder runs", () => {
  assert.deepEqual(getMeetLifecycleBudget({}), { batchSize: 50, maxBatches: 2 });
  assert.deepEqual(
    getMeetLifecycleBudget({
      MEET_LIFECYCLE_BATCH_SIZE: "1000",
      MEET_LIFECYCLE_MAX_BATCHES: "1000",
    }),
    { batchSize: 100, maxBatches: 4 },
  );
});
