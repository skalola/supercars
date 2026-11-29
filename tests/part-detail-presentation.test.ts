import assert from "node:assert/strict";
import test from "node:test";
import {
  formatEnumLabel,
  formatGain,
  formatOfferPrice,
  formatPartPrice,
  getInstallDots,
  getTuningLabel,
  inferMaterial,
} from "@/components/parts/detail/part-detail-formatters";

test("part detail formatting preserves price, gain, and enum labels", () => {
  assert.equal(formatPartPrice(null), "Price pending");
  assert.equal(formatPartPrice(125_000), "$1,250");
  assert.equal(formatOfferPrice(12_345, "USD"), "$123.45");
  assert.equal(formatGain(null, "HP"), "Not captured");
  assert.equal(formatGain(18, "HP"), "+18 HP");
  assert.equal(formatEnumLabel("SOURCE_VERIFIED"), "Source Verified");
});

test("part detail installation presentation remains data driven", () => {
  assert.equal(getInstallDots("easy bolt-on"), 2);
  assert.equal(getInstallDots("professional race install"), 5);
  assert.equal(getTuningLabel("ecu-tuning"), "Recommended");
  assert.equal(getTuningLabel("air-induction"), "Verify");
  assert.equal(getTuningLabel("brakes"), "Not usually required");
  assert.equal(inferMaterial({ name: "Titanium exhaust", description: null, notes: null }), "Titanium");
});
