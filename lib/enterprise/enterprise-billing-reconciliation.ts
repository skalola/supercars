import "server-only";
import { prisma } from "@/lib/prisma";
import type { EnterpriseEnvironment } from "@/modules/enterprise/domain/api-client";
import type { BillingSubscriptionSnapshot } from "@/modules/enterprise-billing/domain/contracts";
import { getEnterprisePlan, isEnterprisePlanCode } from "@/modules/enterprise-billing/domain/plans";
import { deriveBillingReconciliation, mapStripeSubscriptionStatus, shouldApplyProviderEvent } from "@/modules/enterprise-billing/domain/reconciliation";

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

type StripeSubscriptionEvent = {
  id?: string;
  type?: string;
  created?: number;
  data?: { object?: {
    id?: string;
    customer?: string;
    status?: string;
    current_period_start?: number;
    current_period_end?: number;
    cancel_at_period_end?: boolean;
    metadata?: Record<string, string | undefined>;
    items?: { data?: Array<{ price?: { id?: string } }> };
  } };
};

export function isEnterpriseBillingEvent(eventType: string) {
  return SUBSCRIPTION_EVENTS.has(eventType);
}

export async function reconcileEnterpriseBillingEvent(event: StripeSubscriptionEvent) {
  if (!event.id || !event.type || !event.created) throw new Error("Enterprise billing event is incomplete.");
  if (!isEnterpriseBillingEvent(event.type)) return null;
  const object = event.data?.object;
  if (!object?.id || !object.customer) throw new Error("Stripe subscription identity is incomplete.");

  if (object.metadata?.supercarDashAgentBilling === "1") {
    const { reconcileAgentSubscription } = await import("./agent-billing");
    return reconcileAgentSubscription({ id: object.id, customer: object.customer, metadata: object.metadata }, event.id, event.created);
  }

  const existing = await prisma.enterpriseBillingSubscription.findUnique({
    where: { providerSubscriptionId: object.id },
    select: { organizationId: true, environment: true, planCode: true, lastProviderEventAt: true },
  });
  const organizationId = existing?.organizationId || object.metadata?.supercarDashOrganizationId;
  const environment = parseEnvironment(existing?.environment || object.metadata?.supercarDashEnvironment);
  const planCode = existing?.planCode || object.metadata?.supercarDashPlanCode;
  if (!organizationId || !environment || !planCode || !isEnterprisePlanCode(planCode)) {
    throw new Error("Stripe subscription is not mapped to a supported enterprise plan.");
  }
  if (existing && object.metadata?.supercarDashOrganizationId && object.metadata.supercarDashOrganizationId !== existing.organizationId) {
    throw new Error("Stripe subscription organization metadata does not match its durable mapping.");
  }

  const providerEventAt = new Date(event.created * 1000);
  if (!shouldApplyProviderEvent(existing?.lastProviderEventAt || null, providerEventAt)) {
    return { organizationId, applied: false, reason: "STALE_PROVIDER_EVENT" } as const;
  }
  const snapshot: BillingSubscriptionSnapshot = {
    organizationId,
    environment,
    providerCustomerId: object.customer,
    providerSubscriptionId: object.id,
    providerPriceId: object.items?.data?.[0]?.price?.id || null,
    planCode,
    status: event.type === "customer.subscription.deleted" ? "CANCELED" : mapStripeSubscriptionStatus(object.status || "incomplete"),
    currentPeriodStart: timestamp(object.current_period_start),
    currentPeriodEnd: timestamp(object.current_period_end),
    cancelAtPeriodEnd: Boolean(object.cancel_at_period_end),
    providerEventId: event.id,
    providerEventAt,
  };
  const plan = getEnterprisePlan(planCode);
  const commercialGatePassed = validatedPlanCodes().has(planCode);
  const reconciliation = deriveBillingReconciliation({ snapshot, plan, commercialGatePassed });
  const operationNames = plan.operations.map((operation) => operation.operation);

  await prisma.$transaction(async (tx) => {
    await tx.enterpriseBillingSubscription.upsert({
      where: { organizationId_environment: { organizationId, environment } },
      create: billingData(snapshot, reconciliation.overageMode),
      update: billingData(snapshot, reconciliation.overageMode),
    });
    await tx.enterpriseEntitlement.updateMany({
      where: { organizationId, environment, operation: { notIn: operationNames } },
      data: { status: "SUSPENDED" },
    });
    for (const operation of reconciliation.operations) {
      await tx.enterpriseEntitlement.upsert({
        where: { organizationId_environment_operation: { organizationId, environment, operation: operation.operation } },
        create: { organizationId, environment, operation: operation.operation, status: operation.status, endsAt: snapshot.currentPeriodEnd },
        update: { status: operation.status, endsAt: snapshot.currentPeriodEnd },
      });
      await tx.enterpriseQuotaPolicy.upsert({
        where: { organizationId_environment_operation: { organizationId, environment, operation: operation.operation } },
        create: { organizationId, environment, operation: operation.operation, status: operation.status, requestLimit: operation.requestLimit, windowSeconds: operation.windowSeconds },
        update: { status: operation.status, requestLimit: operation.requestLimit, windowSeconds: operation.windowSeconds },
      });
    }
  });
  return { organizationId, applied: true, entitlements: reconciliation.entitlementStatus, commercialGatePassed } as const;
}

function billingData(snapshot: BillingSubscriptionSnapshot, overageMode: string) {
  return {
    organizationId: snapshot.organizationId,
    environment: snapshot.environment,
    provider: "STRIPE",
    providerCustomerId: snapshot.providerCustomerId,
    providerSubscriptionId: snapshot.providerSubscriptionId,
    providerPriceId: snapshot.providerPriceId,
    planCode: snapshot.planCode,
    status: snapshot.status,
    overageMode,
    currentPeriodStart: snapshot.currentPeriodStart,
    currentPeriodEnd: snapshot.currentPeriodEnd,
    cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
    lastProviderEventId: snapshot.providerEventId,
    lastProviderEventAt: snapshot.providerEventAt,
    reconciledAt: new Date(),
  };
}

function validatedPlanCodes() {
  return new Set((process.env.ENTERPRISE_BILLING_VALIDATED_PLAN_CODES || "").split(",").map((value) => value.trim()).filter(isEnterprisePlanCode));
}

function parseEnvironment(value: string | null | undefined): EnterpriseEnvironment | null {
  return value === "test" || value === "live" ? value : null;
}

function timestamp(value: number | undefined) {
  return Number.isFinite(value) ? new Date(Number(value) * 1000) : null;
}
