import {
  PILOT_EVALUATION_VERSION,
  type ManufacturerRoiInputs,
  type PilotRoiResult,
  type SupplierRetailerRoiInputs,
} from "./contracts";

const DISCLAIMER = "Illustrative buyer-input model, not a savings, revenue, accuracy, or performance claim. Validate every assumption with controlled pilot results.";

export function calculateManufacturerRoi(input: ManufacturerRoiInputs): PilotRoiResult {
  validateInputs(input);
  validateRates(input.pilotAdoptionRate, input.retainedServiceRate);
  const participatingVehicles = input.eligibleVehicles * input.pilotAdoptionRate;
  const influencedServiceEvents = participatingVehicles * input.serviceEventsPerVehicle * input.retainedServiceRate;
  const annualGrossValue = influencedServiceEvents * input.contributionPerServiceEvent;
  return result("MANUFACTURER", annualGrossValue, input.annualPlatformCost, [
    { label: "Participating vehicles", value: participatingVehicles, unit: "COUNT" },
    { label: "Influenced service events", value: influencedServiceEvents, unit: "COUNT" },
  ]);
}

export function calculateSupplierRetailerRoi(input: SupplierRetailerRoiInputs): PilotRoiResult {
  validateInputs(input);
  validateRates(
    input.eligibleLookupRate,
    input.conversionRate,
    input.affiliateCommissionRate,
    input.baselineReturnRate,
    input.pilotReturnRate,
  );
  const eligibleLookups = input.monthlyFitmentLookups * 12 * input.eligibleLookupRate;
  const attributedOrders = eligibleLookups * input.conversionRate;
  const affiliateValue = attributedOrders * input.averageOrderValue * input.affiliateCommissionRate;
  const avoidedReturns = attributedOrders * Math.max(0, input.baselineReturnRate - input.pilotReturnRate);
  const avoidedReturnCost = avoidedReturns * input.returnHandlingCost;
  return result("SUPPLIER_RETAILER", affiliateValue + avoidedReturnCost, input.annualPlatformCost, [
    { label: "Eligible annual lookups", value: eligibleLookups, unit: "COUNT" },
    { label: "Attributed orders", value: attributedOrders, unit: "COUNT" },
    { label: "Buyer-modeled affiliate value", value: affiliateValue, unit: "CURRENCY" },
    { label: "Buyer-modeled avoided return cost", value: avoidedReturnCost, unit: "CURRENCY" },
  ]);
}

function result(
  path: PilotRoiResult["path"],
  gross: number,
  cost: number,
  metrics: PilotRoiResult["metrics"],
): PilotRoiResult {
  const annualGrossValue = round(gross);
  const annualNetValue = round(annualGrossValue - cost);
  return {
    version: PILOT_EVALUATION_VERSION,
    path,
    annualGrossValue,
    annualPlatformCost: round(cost),
    annualNetValue,
    roiMultiple: cost === 0 ? null : round(annualNetValue / cost),
    paybackMonths: annualGrossValue <= 0 ? null : round(cost / (annualGrossValue / 12)),
    metrics: metrics.map((metric) => ({ ...metric, value: round(metric.value) })),
    disclaimer: DISCLAIMER,
  };
}

function validateInputs(input: Record<string, number>) {
  for (const [name, value] of Object.entries(input)) {
    if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be finite and non-negative.`);
  }
}

function validateRates(...rates: number[]) {
  if (rates.some((rate) => rate > 1)) throw new Error("Rates must be expressed between 0 and 1.");
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
