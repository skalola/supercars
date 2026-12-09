import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { agentStripeConfig, isAgentPlanCode, stripeAgentRequest } from "./agent-billing-stripe";
import { reportServerError } from "@/lib/observability/error-reporting";

export const agentMeterRoute = "agent.billing.tokens";
const meterRecordId = (runId: string) => "agent-token-" + runId;

export async function recordAgentMeterEvent(tx: Prisma.TransactionClient, run: {
  id: string; organizationId: string; actorCredentialId: string | null; conversationId: string | null;
  siteAdminRun: boolean; status: string; totalTokens: number | null; createdAt: Date; completedAt: Date | null;
}) {
  const config = agentStripeConfig();
  if (!config || run.siteAdminRun || run.status !== "COMPLETED" || !run.totalTokens || run.totalTokens < 0 ||
    !run.conversationId || !run.completedAt) return false;
  const [subscription, conversation] = await Promise.all([
    tx.enterpriseBillingSubscription.findUnique({ where: { organizationId_environment: { organizationId: run.organizationId, environment: config.mode } } }),
    tx.enterpriseEnquiryConversation.findUnique({
      where: { organizationId_id: { organizationId: run.organizationId, id: run.conversationId } },
      select: { credentialEnvironment: true, datasetRevision: { select: { classification: true } } },
    }),
  ]);
  if (!subscription?.providerSubscriptionId || !isAgentPlanCode(subscription.planCode) || subscription.status !== "ACTIVE" ||
    !subscription.currentPeriodStart || !subscription.currentPeriodEnd ||
    run.createdAt < subscription.currentPeriodStart || run.completedAt >= subscription.currentPeriodEnd ||
    conversation?.datasetRevision.classification !== "CUSTOMER" ||
    (run.actorCredentialId && conversation.credentialEnvironment !== "live")) return false;

  await tx.enterpriseAuditEvent.create({
    data: {
      id: meterRecordId(run.id), organizationId: run.organizationId, requestId: run.id, method: "POST",
      resource: config.mode, route: agentMeterRoute, requiredScope: "billing:meter", outcome: "pending", status: 202,
      occurredAt: run.completedAt, context: { tokens: run.totalTokens, customer: subscription.providerCustomerId, eventName: config.eventName },
    },
  });
  return true;
}

export async function deliverAgentMeterEvent(id: string) {
  const config = agentStripeConfig();
  if (!config) return "unavailable";
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
    const event = await tx.enterpriseAuditEvent.findUnique({ where: { id } });
    if (!event || event.route !== agentMeterRoute || event.resource !== config.mode || event.outcome !== "pending") return "ignored";
    const context = event.context;
    if (!context || typeof context !== "object" || Array.isArray(context) ||
      typeof context.tokens !== "number" || typeof context.customer !== "string" || context.eventName !== config.eventName) {
      throw new Error("The stored agent token event is invalid.");
    }
    // Stripe idempotency keys can expire after 24 hours. Route older uncertain deliveries to review.
    if (Date.now() - event.occurredAt.getTime() > 23 * 3_600_000) {
      await tx.enterpriseAuditEvent.update({ where: { id }, data: { outcome: "review", status: 409 } });
      reportServerError(new Error("An agent token event needs manual Stripe reconciliation."), { route: agentMeterRoute });
      return "review";
    }
    await stripeAgentRequest("/billing/meter_events", new URLSearchParams({
      identifier: id, event_name: config.eventName, timestamp: String(Math.floor(event.occurredAt.getTime() / 1_000)),
      "payload[stripe_customer_id]": context.customer, "payload[value]": String(context.tokens),
    }), id);
    await tx.enterpriseAuditEvent.update({ where: { id }, data: { outcome: "success", status: 200 } });
    return "delivered";
  }, { timeout: 12_000 });
}

export async function sendAgentMeterEvent(runId: string) {
  try {
    await deliverAgentMeterEvent(meterRecordId(runId));
  } catch (error) {
    reportServerError(error, { route: agentMeterRoute });
  }
}

export async function flushAgentMeterEvents() {
  const config = agentStripeConfig();
  if (!config) return { delivered: 0, review: 0, failed: 0 };
  const pending = await prisma.enterpriseAuditEvent.findMany({
    where: { route: agentMeterRoute, resource: config.mode, outcome: "pending" },
    orderBy: { occurredAt: "asc" }, take: 48, select: { id: true },
  });
  const results = [];
  for (let start = 0; start < pending.length; start += 6) {
    results.push(...await Promise.allSettled(pending.slice(start, start + 6).map(({ id }) => deliverAgentMeterEvent(id))));
  }
  return {
    delivered: results.filter((result) => result.status === "fulfilled" && result.value === "delivered").length,
    review: results.filter((result) => result.status === "fulfilled" && result.value === "review").length,
    failed: results.filter((result) => result.status === "rejected").length,
  };
}
