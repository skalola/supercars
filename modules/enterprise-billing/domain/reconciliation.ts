import type { BillingSubscriptionSnapshot, EnterpriseBillingStatus, EnterprisePlan } from "./contracts";

export function mapStripeSubscriptionStatus(value: string): EnterpriseBillingStatus {
  if (value === "trialing" || value === "active" || value === "past_due" || value === "paused" || value === "canceled") {
    return value.toUpperCase() as EnterpriseBillingStatus;
  }
  return "INCOMPLETE";
}

export function deriveBillingReconciliation({
  snapshot,
  plan,
  commercialGatePassed,
}: {
  snapshot: BillingSubscriptionSnapshot;
  plan: EnterprisePlan;
  commercialGatePassed: boolean;
}) {
  const providerActive = snapshot.status === "ACTIVE" || snapshot.status === "TRIALING";
  const entitlementStatus = providerActive && commercialGatePassed ? "ACTIVE" : "SUSPENDED";
  return {
    subscriptionStatus: snapshot.status,
    entitlementStatus,
    overageMode: commercialGatePassed ? plan.overageMode : "BLOCK" as const,
    operations: plan.operations.map((operation) => ({ ...operation, status: entitlementStatus })),
  };
}

export function shouldApplyProviderEvent(lastEventAt: Date | null, incomingEventAt: Date) {
  return lastEventAt === null || incomingEventAt >= lastEventAt;
}
