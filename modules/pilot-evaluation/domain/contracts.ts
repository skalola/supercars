export const PILOT_EVALUATION_VERSION = "1.0.0" as const;

export type PilotPath = "MANUFACTURER" | "SUPPLIER_RETAILER";

export type ManufacturerRoiInputs = {
  eligibleVehicles: number;
  pilotAdoptionRate: number;
  serviceEventsPerVehicle: number;
  retainedServiceRate: number;
  contributionPerServiceEvent: number;
  annualPlatformCost: number;
};

export type SupplierRetailerRoiInputs = {
  monthlyFitmentLookups: number;
  eligibleLookupRate: number;
  conversionRate: number;
  averageOrderValue: number;
  affiliateCommissionRate: number;
  baselineReturnRate: number;
  pilotReturnRate: number;
  returnHandlingCost: number;
  annualPlatformCost: number;
};

export type PilotRoiResult = {
  version: typeof PILOT_EVALUATION_VERSION;
  path: PilotPath;
  annualGrossValue: number;
  annualPlatformCost: number;
  annualNetValue: number;
  roiMultiple: number | null;
  paybackMonths: number | null;
  metrics: ReadonlyArray<{ label: string; value: number; unit: "COUNT" | "CURRENCY" }>;
  disclaimer: string;
};
