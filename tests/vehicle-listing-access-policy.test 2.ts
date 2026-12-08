import assert from "node:assert/strict";
import test from "node:test";
import { getPurchaseListingIneligibility } from "../lib/vehicles/listing-access-policy";

const eligibleListing = {
  status: "ACTIVE",
  validationStatus: "VALID",
  priceStatus: "PRICE_VALID",
  sellerId: "seller-1",
  vehicle: { ownerId: "seller-1", status: "CLAIMED" },
};

test("seller listings remain purchasable only while the seller controls the claimed vehicle", () => {
  assert.equal(getPurchaseListingIneligibility(eligibleListing), null);
  assert.equal(getPurchaseListingIneligibility({
    ...eligibleListing,
    vehicle: { ownerId: "new-owner", status: "CLAIMED" },
  }), "The seller no longer controls this vehicle.");
  assert.equal(getPurchaseListingIneligibility({
    ...eligibleListing,
    vehicle: { ownerId: null, status: "UNCLAIMED" },
  }), "The seller no longer controls this vehicle.");
});

test("inactive and invalid listings are rejected before purchase creation", () => {
  assert.equal(getPurchaseListingIneligibility({ ...eligibleListing, status: "REMOVED" }), "This listing is no longer active.");
  assert.equal(getPurchaseListingIneligibility({
    ...eligibleListing,
    validationStatus: "INVALID",
  }), "This listing is not eligible for purchase.");
});
