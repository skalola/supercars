import type { EnterpriseEnvironment } from "@/modules/enterprise/domain/api-client";

export const ENTERPRISE_BILLING_VERSION = "1.0.0" as const;
export const ENTERPRISE_PLAN_CODES = ["PILOT_MANUFACTURER", "PILOT_SUPPLIER_RETAILER"] as const;
export type EnterprisePlanCode = typeof ENTERPRISE_PLAN_CODES[number];
export type EnterpriseBillingStatus = "INCOMPLETE" | "TRIALING" | "ACTIVE" | "PAST_DUE" | "PAUSED" | "CANCELED";
export type EnterpriseOverageMode = "BLOCK" | "METERED";

export type EnterprisePlan = {
  code: EnterprisePlanCode;
  operations: ReadonlyArray<{ operation: string; requestLimit: number; windowSeconds: number }>;
  overageMode: EnterpriseOverageMode;
};

export type BillingSubscriptionSnapshot = {
  organizationId: string;
  environment: EnterpriseEnvironment;
  providerCustomerId: string;
  providerSubscriptionId: string;
  providerPriceId: string | null;
  planCode: EnterprisePlanCode;
  status: EnterpriseBillingStatus;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  providerEventId: string;
  providerEventAt: Date;
};
