import { ENTERPRISE_PLAN_CODES, type EnterprisePlan, type EnterprisePlanCode } from "./contracts";

export const ENTERPRISE_PLANS: ReadonlyArray<EnterprisePlan> = [
  {
    code: "PILOT_MANUFACTURER",
    overageMode: "BLOCK",
    operations: [
      { operation: "vehicle.resolve", requestLimit: 10_000, windowSeconds: 2_592_000 },
      { operation: "maintenance.evaluate", requestLimit: 5_000, windowSeconds: 2_592_000 },
      { operation: "vehicle.resolve.batch", requestLimit: 100, windowSeconds: 2_592_000 },
    ],
  },
  {
    code: "PILOT_SUPPLIER_RETAILER",
    overageMode: "BLOCK",
    operations: [
      { operation: "vehicle.resolve", requestLimit: 25_000, windowSeconds: 2_592_000 },
      { operation: "fitment.evaluate", requestLimit: 25_000, windowSeconds: 2_592_000 },
      { operation: "vehicle.resolve.batch", requestLimit: 500, windowSeconds: 2_592_000 },
    ],
  },
] as const;

export function isEnterprisePlanCode(value: string): value is EnterprisePlanCode {
  return (ENTERPRISE_PLAN_CODES as ReadonlyArray<string>).includes(value);
}

export function getEnterprisePlan(code: EnterprisePlanCode) {
  return ENTERPRISE_PLANS.find((plan) => plan.code === code)!;
}
