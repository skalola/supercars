import type { EnterpriseOverageMode } from "./contracts";

export function evaluateEnterpriseOverage({
  requestCount,
  requestLimit,
  overageMode,
  commercialGatePassed,
}: {
  requestCount: number;
  requestLimit: number;
  overageMode: EnterpriseOverageMode;
  commercialGatePassed: boolean;
}) {
  if (!Number.isInteger(requestCount) || requestCount < 0 || !Number.isInteger(requestLimit) || requestLimit < 1) {
    throw new Error("Usage and limits must be valid non-negative integers.");
  }
  const overageUnits = Math.max(0, requestCount - requestLimit);
  if (overageUnits === 0) return { allowed: true, billableUnits: 0, code: "WITHIN_ALLOWANCE" } as const;
  if (overageMode !== "METERED" || !commercialGatePassed) {
    return { allowed: false, billableUnits: 0, code: "HARD_LIMIT_REACHED" } as const;
  }
  return { allowed: true, billableUnits: overageUnits, code: "METERED_OVERAGE" } as const;
}
