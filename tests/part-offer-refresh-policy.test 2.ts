import assert from "node:assert/strict";
import test from "node:test";
import {
  COMPONENT_OFFER_TTL_MS,
  FAILED_RETRY_TTL_MS,
  getOfferRefreshTtlMs,
  isOfferRefreshDue,
  RUNNING_LOCK_TTL_MS,
} from "../lib/parts/offer-refresh-policy";

const now = new Date("2026-11-29T18:00:00.000Z");

test("successful offer caches use the normal twelve-hour lifetime", () => {
  assert.equal(getOfferRefreshTtlMs("COMPLETED"), COMPONENT_OFFER_TTL_MS);
  assert.equal(isOfferRefreshDue({
    status: "COMPLETED",
    lastSearchedAt: new Date(now.getTime() - COMPONENT_OFFER_TTL_MS + 1),
    now,
  }), false);
  assert.equal(isOfferRefreshDue({
    status: "COMPLETED",
    lastSearchedAt: new Date(now.getTime() - COMPONENT_OFFER_TTL_MS),
    now,
  }), true);
});

test("empty and failed searches are negative-cached before retry", () => {
  for (const status of ["FAILED", "API_ERROR", "ZERO_OFFERS", "SEARCH_EXHAUSTED", "LOW_CONFIDENCE_ONLY"]) {
    assert.equal(getOfferRefreshTtlMs(status), FAILED_RETRY_TTL_MS);
    assert.equal(isOfferRefreshDue({
      status,
      lastSearchedAt: new Date(now.getTime() - FAILED_RETRY_TTL_MS + 1),
      now,
    }), false);
  }
});

test("running refresh locks expire so crashed work can be recovered", () => {
  assert.equal(getOfferRefreshTtlMs("RUNNING"), RUNNING_LOCK_TTL_MS);
  assert.equal(isOfferRefreshDue({
    status: "RUNNING",
    lastSearchedAt: new Date(now.getTime() - RUNNING_LOCK_TTL_MS + 1),
    now,
  }), false);
  assert.equal(isOfferRefreshDue({
    status: "RUNNING",
    lastSearchedAt: new Date(now.getTime() - RUNNING_LOCK_TTL_MS),
    now,
  }), true);
});

test("an unsearched mapping is scheduled while an existing running marker is respected", () => {
  assert.equal(isOfferRefreshDue({ status: "UNMAPPED", lastSearchedAt: null, now }), true);
  assert.equal(isOfferRefreshDue({ status: "RUNNING", lastSearchedAt: null, now }), false);
});
