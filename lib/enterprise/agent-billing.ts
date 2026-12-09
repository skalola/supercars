import "server-only";
import { prisma } from "@/lib/prisma";
import { enquiryPilotSlug, isCompanyProviderApproved, startEnquiryPilot } from "@/lib/enterprise/parts-enquiries";
import { agentPilotPlans, type AgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { mapStripeSubscriptionStatus } from "@/modules/enterprise-billing/domain/reconciliation";
import { agentMeterRoute } from "./agent-billing-meter";
import { agentBillingMetadata, agentBillingMode, agentCheckoutEnabled, agentPlanCode, agentStripeConfig, isAgentPlanCode, matchStripePlan, stripeAgentRequest, stripeDate, verifyAgentStripePrices, type AgentStripeSubscription } from "./agent-billing-stripe";

const terminal = ["CANCELED", "INCOMPLETE_EXPIRED"];
const periodLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const formatAgentBillingDate = (date: Date) => periodLabel.format(date);

export function canPurchaseAgentPlan(workspaceId?: string) {
  return agentCheckoutEnabled() && (agentBillingMode() === "test" ||
    Boolean(workspaceId && process.env.GROQ_API_KEY?.trim() && isCompanyProviderApproved(workspaceId)));
}

export async function getAgentBillingAccount(userId: string) {
  const mode = agentBillingMode();
  const workspace = await prisma.enterpriseOrganization.findFirst({
    where: { slug: enquiryPilotSlug(userId), memberships: { some: { userId } } },
    select: {
      id: true,
      billingSubscriptions: { where: { environment: mode ?? "disabled" } },
    },
  });
  const subscription = workspace?.billingSubscriptions.find((entry) => isAgentPlanCode(entry.planCode)) ?? null;
  const pending = !!subscription?.providerSubscriptionId && !terminal.includes(subscription.status);
  const plan = pending ? agentPilotPlans.find((item) => agentPlanCode(item) === subscription?.planCode) ?? null : null;
  const active = plan && subscription?.status === "ACTIVE";
  return { workspace, subscription, plan, active, pending };
}

export async function getAgentUsage(userId: string, account: Awaited<ReturnType<typeof getAgentBillingAccount>>, selectedMonth: unknown) {
  const now = new Date();
  const month = typeof selectedMonth === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(selectedMonth) &&
    selectedMonth <= now.toISOString().slice(0, 7) ? selectedMonth : null;
  const start = month ? new Date(month + "-01T00:00:00Z") :
    (account.active && account.subscription?.currentPeriodStart) || new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = (!month && account.active && account.subscription?.currentPeriodEnd) ||
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const [runs, metered] = await Promise.all([prisma.$queryRaw<Array<{ day: string; input: number; output: number; total: number }>>`
    SELECT to_char("completedAt", 'YYYY-MM-DD') AS day,
      COALESCE(sum("promptTokens"), 0)::float8 AS input,
      COALESCE(sum("completionTokens"), 0)::float8 AS output,
      COALESCE(sum("totalTokens"), 0)::float8 AS total
    FROM "EnterpriseRecoveryAgentRun"
    WHERE "actorUserId" = ${userId} AND "actorCredentialId" IS NULL AND "siteAdminRun" = false
      AND "status" = 'COMPLETED' AND "totalTokens" > 0
      AND "completedAt" >= ${start} AND "completedAt" < ${end}
    GROUP BY day ORDER BY day
  `, account.workspace && account.subscription ? prisma.$queryRaw<Array<{ total: number }>>`
    SELECT COALESCE(sum((context->>'tokens')::bigint), 0)::float8 AS total
    FROM "EnterpriseAuditEvent"
    WHERE "organizationId" = ${account.workspace.id} AND route = ${agentMeterRoute}
      AND resource = ${account.subscription.environment} AND outcome = 'success'
      AND "occurredAt" >= ${start} AND "occurredAt" < ${end}
  ` : []]);
  return { start, end, month, runs, input: runs.reduce((sum, run) => sum + run.input, 0),
    output: runs.reduce((sum, run) => sum + run.output, 0),
    total: runs.reduce((sum, run) => sum + run.total, 0), billed: metered[0]?.total ?? 0 };
}

type Checkout = { id: string; status: string; url: string | null; subscription: string | null; metadata?: { agent_plan?: string } };

export async function startAgentCheckout(user: { id: string; email: string }, plan: AgentPilotPlan, returnUrl: URL) {
  const config = agentStripeConfig();
  if (!config || !agentCheckoutEnabled()) throw new Error("Stripe Checkout is unavailable.");
  const account = await getAgentBillingAccount(user.id);
  if (!canPurchaseAgentPlan(account.workspace?.id)) throw new Error("The workspace is awaiting approval.");
  const [prices, workspace] = await Promise.all([verifyAgentStripePrices(plan), startEnquiryPilot(user.id)]);
  const key = { organizationId: workspace.id, environment: config.mode };
  const checkoutKey = `${workspace.id}:${config.mode}`;

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${checkoutKey}))`;
    const owned = await tx.enterpriseOrganization.findFirst({
      where: { id: workspace.id, slug: enquiryPilotSlug(user.id), status: "ACTIVE", memberships: { some: { userId: user.id } } },
      select: { id: true },
    });
    if (!owned) throw new Error("The subscribed workspace is unavailable.");
    const current = await tx.enterpriseBillingSubscription.findUnique({ where: { organizationId_environment: key } });
    if (current && (!isAgentPlanCode(current.planCode) || (current.providerSubscriptionId && !terminal.includes(current.status)))) return null;

    const customer = current?.providerCustomerId ?? (await stripeAgentRequest<{ id: string }>("/customers",
      new URLSearchParams({ email: user.email, "metadata[supercarDashOrganizationId]": workspace.id }),
      "agent-customer-" + checkoutKey)).id;
    if (!current) await tx.enterpriseBillingSubscription.create({ data: {
      ...key, providerCustomerId: customer, planCode: agentPlanCode(plan), status: "INCOMPLETE",
    } });

    const sessions = await stripeAgentRequest<{ data: Checkout[] }>("/checkout/sessions?" + new URLSearchParams({ customer, limit: "10" }));
    const previous = sessions.data.find((entry) => entry.metadata?.agent_plan);
    if (previous?.status === "complete" && previous.subscription !== current?.providerSubscriptionId) return null;
    if (previous?.status === "open") {
      if (previous.metadata?.agent_plan === plan.id && previous.url) return previous.url;
      await stripeAgentRequest("/checkout/sessions/" + encodeURIComponent(previous.id) + "/expire", new URLSearchParams());
    }

    const success = new URL(returnUrl);
    success.search = "?status=checkout-return";
    const cancel = new URL(returnUrl);
    cancel.searchParams.set("plan", plan.id);
    const body = new URLSearchParams({
      customer, mode: "subscription", success_url: success.href, cancel_url: cancel.href,
      "line_items[0][price]": prices.base, "line_items[0][quantity]": "1", "line_items[1][price]": prices.usage,
      "metadata[agent_plan]": plan.id, "subscription_data[billing_mode][type]": "flexible",
      [`subscription_data[metadata][${agentBillingMetadata}]`]: "1",
      "subscription_data[metadata][supercarDashOrganizationId]": workspace.id,
      "subscription_data[metadata][supercarDashEnvironment]": config.mode,
    });
    const session = await stripeAgentRequest<Checkout>("/checkout/sessions", body,
      `agent-checkout-${checkoutKey}-${plan.id}-${previous?.id ?? "first"}-${Math.floor(Date.now() / 86_400_000)}`);
    if (!session.url) throw new Error("Stripe did not return a Checkout URL.");
    return session.url;
  }, { timeout: 24_000 });
}

export async function openAgentBillingPortal(userId: string, returnUrl: URL) {
  const [{ subscription }, config] = await Promise.all([getAgentBillingAccount(userId), agentStripeConfig()]);
  if (!config || !subscription?.providerSubscriptionId) throw new Error("No paid billing account was found.");
  const portal = await stripeAgentRequest<{ url: string }>("/billing_portal/sessions", new URLSearchParams({
    customer: subscription.providerCustomerId, return_url: returnUrl.href, configuration: config.portalConfiguration,
  }));
  return portal.url;
}

export async function scheduleAgentUpgrade(userId: string, target: AgentPilotPlan) {
  const account = await getAgentBillingAccount(userId);
  const { subscription, plan } = account;
  if (!canPurchaseAgentPlan(account.workspace?.id) || !plan || !account.active || !subscription?.providerSubscriptionId ||
    target.monthlyFeeUsd <= plan.monthlyFeeUsd) throw new Error("The requested upgrade is unavailable.");

  const [prices, current] = await Promise.all([
    verifyAgentStripePrices(target),
    stripeAgentRequest<AgentStripeSubscription>("/subscriptions/" + encodeURIComponent(subscription.providerSubscriptionId)),
  ]);
  const pair = matchStripePlan(current);
  const baseItem = current.items.data.find(({ price }) => price.id === pair?.base);
  const start = baseItem?.current_period_start ?? current.current_period_start;
  const end = baseItem?.current_period_end ?? current.current_period_end;
  if (pair?.plan.id !== plan.id || current.customer !== subscription.providerCustomerId || current.status !== "active" ||
    current.cancel_at_period_end || current.cancel_at || !start || !end || end <= Date.now() / 1000) throw new Error("The subscription is unavailable for upgrades.");

  type Schedule = { id: string; metadata?: Record<string, string>; phases: Array<{ start_date: number }> };
  const scheduleKey = `${current.id}-${end}`;
  const schedule = current.schedule
    ? await stripeAgentRequest<Schedule>("/subscription_schedules/" + encodeURIComponent(current.schedule))
    : await stripeAgentRequest<Schedule>("/subscription_schedules",
      new URLSearchParams({ from_subscription: current.id }), "agent-upgrade-create-" + scheduleKey);
  if (schedule.metadata?.pending_agent_plan === target.id && schedule.metadata?.agent_renewal_key === scheduleKey) return;
  if (schedule.phases.some((phase) => phase.start_date >= end)) throw new Error("A subscription change is already scheduled.");
  const body = new URLSearchParams({
    end_behavior: "release", proration_behavior: "none",
    "metadata[pending_agent_plan]": target.id, "metadata[agent_renewal_key]": scheduleKey,
    "phases[0][start_date]": String(schedule.phases[0]?.start_date ?? start), "phases[0][end_date]": String(end),
    "phases[0][items][0][price]": pair.base, "phases[0][items][0][quantity]": "1", "phases[0][items][1][price]": pair.usage,
    "phases[1][start_date]": String(end), "phases[1][duration][interval]": "month", "phases[1][duration][interval_count]": "1",
    "phases[1][proration_behavior]": "none",
    "phases[1][items][0][price]": prices.base, "phases[1][items][0][quantity]": "1", "phases[1][items][1][price]": prices.usage,
  });
  for (const phase of [0, 1]) {
    for (const field of [agentBillingMetadata, "supercarDashOrganizationId", "supercarDashEnvironment"]) {
      const value = current.metadata?.[field];
      if (value) body.set(`phases[${phase}][metadata][${field}]`, value);
    }
  }
  await stripeAgentRequest("/subscription_schedules/" + encodeURIComponent(schedule.id), body, "agent-upgrade-set-" + scheduleKey);
}

export async function reconcileAgentSubscription(object: { id: string; customer: string; metadata?: Record<string, string | undefined> }, eventId: string, eventCreated: number) {
  const mode = agentBillingMode();
  const organizationId = object.metadata?.supercarDashOrganizationId;
  if (!mode || !organizationId || object.metadata?.supercarDashEnvironment !== mode) throw new Error("Agent billing environment does not match.");
  const key = { organizationId, environment: mode };
  const current = await stripeAgentRequest<AgentStripeSubscription>("/subscriptions/" + encodeURIComponent(object.id));
  const pair = matchStripePlan(current);
  const base = current.items.data.find(({ price }) => price.id === pair?.base);
  if (!pair || current.customer !== object.customer || current.livemode !== (mode === "live") ||
    current.metadata?.[agentBillingMetadata] !== "1" || current.metadata.supercarDashOrganizationId !== organizationId) {
    throw new Error("Stripe subscription does not match a configured agent plan.");
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${organizationId}:${mode}`}))`;
    const existing = await tx.enterpriseBillingSubscription.findUnique({ where: { organizationId_environment: key } });
    const eventAt = new Date(eventCreated * 1_000);
    if (!existing || !isAgentPlanCode(existing.planCode) || existing.providerCustomerId !== current.customer ||
      (existing.providerSubscriptionId && existing.providerSubscriptionId !== current.id &&
        (!terminal.includes(existing.status) || current.status === "canceled" || current.status === "incomplete_expired")) ||
      (existing.lastProviderEventAt && existing.lastProviderEventAt > eventAt)) return { organizationId, applied: false };
    await tx.enterpriseBillingSubscription.update({ where: { id: existing.id }, data: {
      planCode: agentPlanCode(pair.plan), providerSubscriptionId: current.id, providerPriceId: pair.base,
      status: current.status === "incomplete_expired" || current.status === "unpaid" ? current.status.toUpperCase() : mapStripeSubscriptionStatus(current.status),
      currentPeriodStart: stripeDate(base?.current_period_start ?? current.current_period_start),
      currentPeriodEnd: stripeDate(base?.current_period_end ?? current.current_period_end), cancelAtPeriodEnd: Boolean(current.cancel_at_period_end || current.cancel_at),
      lastProviderEventAt: eventAt, lastProviderEventId: eventId, reconciledAt: new Date(),
    } });
    return { organizationId, applied: true };
  });
}
