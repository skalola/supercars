import assert from "node:assert/strict";
import test from "node:test";
import { PILOT_CONFIGURATIONS, getPilotConfiguration } from "@/modules/pilot-evaluation/domain/pilot-configurations";
import { calculateManufacturerRoi, calculateSupplierRetailerRoi } from "@/modules/pilot-evaluation/domain/roi";

test("manufacturer ROI uses only buyer-provided lifecycle assumptions", () => {
  const result = calculateManufacturerRoi({ eligibleVehicles: 10_000, pilotAdoptionRate: 0.1, serviceEventsPerVehicle: 1.5, retainedServiceRate: 0.2, contributionPerServiceEvent: 250, annualPlatformCost: 25_000 });
  assert.equal(result.annualGrossValue, 75_000);
  assert.equal(result.annualNetValue, 50_000);
  assert.equal(result.roiMultiple, 2);
  assert.equal(result.paybackMonths, 4);
  assert.match(result.disclaimer, /not a savings, revenue, accuracy, or performance claim/i);
});

test("supplier ROI separates affiliate value from avoided return cost", () => {
  const result = calculateSupplierRetailerRoi({ monthlyFitmentLookups: 50_000, eligibleLookupRate: 0.8, conversionRate: 0.025, averageOrderValue: 350, affiliateCommissionRate: 0.06, baselineReturnRate: 0.12, pilotReturnRate: 0.09, returnHandlingCost: 45, annualPlatformCost: 25_000 });
  assert.deepEqual(result.metrics.slice(2).map((metric) => metric.value), [252_000, 16_200]);
  assert.equal(result.annualGrossValue, 268_200);
  assert.equal(result.annualNetValue, 243_200);
});

test("supplier model never treats a higher pilot return rate as savings", () => {
  const result = calculateSupplierRetailerRoi({ monthlyFitmentLookups: 100, eligibleLookupRate: 1, conversionRate: 1, averageOrderValue: 0, affiliateCommissionRate: 0, baselineReturnRate: 0.1, pilotReturnRate: 0.2, returnHandlingCost: 100, annualPlatformCost: 0 });
  assert.equal(result.metrics[3].value, 0);
  assert.equal(result.annualGrossValue, 0);
  assert.equal(result.paybackMonths, null);
});

test("ROI models reject invalid assumptions instead of silently normalizing them", () => {
  assert.throws(() => calculateManufacturerRoi({ eligibleVehicles: -1, pilotAdoptionRate: 0, serviceEventsPerVehicle: 0, retainedServiceRate: 0, contributionPerServiceEvent: 0, annualPlatformCost: 0 }), /non-negative/);
  assert.throws(() => calculateManufacturerRoi({ eligibleVehicles: 1, pilotAdoptionRate: 1.1, serviceEventsPerVehicle: 0, retainedServiceRate: 0, contributionPerServiceEvent: 0, annualPlatformCost: 0 }), /between 0 and 1/);
});

test("pilot paths are independent and carry explicit branding and validation boundaries", () => {
  assert.equal(PILOT_CONFIGURATIONS.length, 2);
  assert.match(getPilotConfiguration("MANUFACTURER").disclosure, /Independent demonstration/);
  assert.match(getPilotConfiguration("MANUFACTURER").disclosure, /written authorization/);
  assert.match(getPilotConfiguration("SUPPLIER_RETAILER").disclosure, /does not claim supplier approval/);
});
