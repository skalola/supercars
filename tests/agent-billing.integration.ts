// Run with an isolated, migrated test DB and node --conditions=react-server --import tsx --test tests/agent-billing.integration.ts.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { prisma } from "@/lib/prisma";
import { getAgentBillingAccount, getAgentUsage, openAgentBillingPortal, scheduleAgentUpgrade, startAgentCheckout } from "@/lib/enterprise/agent-billing";
import { deliverAgentMeterEvent, recordAgentMeterEvent } from "@/lib/enterprise/agent-billing-meter";
import { agentCheckoutEnabled, agentCheckoutPublishableKey, type AgentStripeSubscription } from "@/lib/enterprise/agent-billing-stripe";
import { reconcileEnterpriseBillingEvent } from "@/lib/enterprise/enterprise-billing-reconciliation";
import { agentPilotPlans } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

const database = process.env.TEST_AGENT_BILLING_DATABASE_URL;
const [good, better] = agentPilotPlans;

test("Checkout, webhook, eligible metering, account access and renewal upgrade stay isolated", { skip: !database }, async (t) => {
  assert.ok(database);
  process.env.DATABASE_URL = database;
  Object.assign(process.env, {
    AGENT_BILLING_ENABLED: "true", STRIPE_SECRET_KEY: "sk_test_fixture", AGENT_STRIPE_METER_ID: "mtr_fixture",
    STRIPE_PUBLISHABLE_KEY: "pk_live_fixture", AGENT_STRIPE_METER_EVENT: "agent_fixture",
    AGENT_STRIPE_PORTAL_CONFIGURATION_ID: "bpc_fixture", CRON_SECRET: "fixture",
  });
  const prices = new Map<string, { type: string; cents: number }>(agentPilotPlans.flatMap((plan) => {
    const name = plan.id.toUpperCase();
    const base = "price_" + plan.id + "base";
    const usage = "price_" + plan.id + "tokens";
    process.env[`AGENT_${name}_STRIPE_BASE_PRICE_ID`] = base;
    process.env[`AGENT_${name}_STRIPE_TOKEN_PRICE_ID`] = usage;
    return [[base, { type: "licensed", cents: plan.monthlyFeeUsd * 100 }], [usage, { type: "metered", cents: plan.tokenRateCentsPerMillion / 1_000_000 }]] as const;
  }));
  assert.equal(agentCheckoutEnabled(), true);
  assert.equal(agentCheckoutPublishableKey(), null);
  process.env.STRIPE_PUBLISHABLE_KEY = "pk_test_fixture";
  assert.equal(agentCheckoutPublishableKey(), "pk_test_fixture");
  const buyer = await prisma.user.create({ data: { email: `stripe-${randomUUID()}@example.test` }, select: { id: true, email: true } });
  const other = await prisma.user.create({ data: { email: `other-${randomUUID()}@example.test` }, select: { id: true } });
  assert.ok(buyer.email);
  const user = { id: buyer.id, email: buyer.email };
  t.after(async () => {
    await prisma.enterpriseAuditEvent.deleteMany({ where: { organization: { memberships: { some: { userId: buyer.id } } } } });
    await prisma.enterpriseOrganization.deleteMany({ where: { memberships: { some: { userId: buyer.id } } } });
    await prisma.user.deleteMany({ where: { id: { in: [buyer.id, other.id] } } });
    await prisma.$disconnect();
  });

  const now = Math.floor(Date.now() / 1_000);
  const start = now - 3600;
  const end = now + 30 * 86_400;
  const schedule = { id: "sub_sched_fixture", phases: [{ start_date: start }] };
  let checkoutCount = 0;
  let meterCount = 0;
  type CheckoutFixture = { id: string; status: string; client_secret: string | null; subscription: string | null; metadata: { agent_plan: string } };
  let checkout: CheckoutFixture | null = {
    id: "cs_test_hosted", status: "open", client_secret: null, subscription: null, metadata: { agent_plan: "good" },
  };
  let hostedSessionExpired = false;
  let incorrectPrice = false;
  t.mock.method(globalThis, "fetch", async (input: URL | string, init?: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.origin, "https://api.stripe.com");
    const body = init?.body as URLSearchParams | undefined;
    const parts = url.pathname.split("/");
    if (url.pathname.startsWith("/v1/prices/")) {
      const price = prices.get(parts.at(-1)!);
      assert.ok(price);
      return Response.json({ active: true, livemode: false, currency: "usd", billing_scheme: "per_unit",
        unit_amount_decimal: String(price.cents + (incorrectPrice ? 1 : 0)), recurring: { interval: "month", interval_count: 1, usage_type: price.type, meter: "mtr_fixture" } });
    }
    if (url.pathname === "/v1/billing/meters/mtr_fixture") return Response.json({
      status: "active", event_name: "agent_fixture", default_aggregation: { formula: "sum" },
      customer_mapping: { type: "by_id", event_payload_key: "stripe_customer_id" }, value_settings: { event_payload_key: "value" },
    });
    if (url.pathname === "/v1/customers") return Response.json({ id: "cus_agent_fixture" });
    if (url.pathname === "/v1/checkout/sessions" && !body) return Response.json({ data: checkout ? [checkout] : [] });
    if (url.pathname === "/v1/checkout/sessions/cs_test_hosted/expire" && body) {
      hostedSessionExpired = true;
      return Response.json({ status: "expired" });
    }
    if (url.pathname === "/v1/checkout/sessions" && body) {
      checkoutCount++;
      assert.equal(body.get("mode"), "subscription");
      assert.equal(body.get("ui_mode"), "embedded_page");
      assert.equal(body.get("redirect_on_completion"), "if_required");
      assert.equal(body.get("return_url"), "https://developers.supercardash.com/billing?status=checkout-return");
      assert.equal(body.has("success_url") || body.has("cancel_url"), false);
      assert.equal(body.get("line_items[0][price]"), "price_goodbase");
      assert.equal(body.get("line_items[1][price]"), "price_goodtokens");
      assert.equal(body.has("line_items[1][quantity]"), false);
      assert.equal(body.get("subscription_data[metadata][supercarDashAgentBilling]"), "1");
      checkout = { id: "cs_test_fixture", status: "open", client_secret: "cs_test_fixture_secret_stub", subscription: null, metadata: { agent_plan: "good" } };
      return Response.json(checkout);
    }
    if (url.pathname === "/v1/subscriptions/sub_agent_fixture") return Response.json(subscription);
    if (url.pathname === "/v1/billing/meter_events" && body) {
      meterCount++;
      assert.equal(body.get("payload[value]"), "321");
      assert.equal(body.get("payload[stripe_customer_id]"), "cus_agent_fixture");
      assert.equal(body.get("identifier"), new Headers(init?.headers).get("idempotency-key"));
      return Response.json({ identifier: body.get("identifier") });
    }
    if (url.pathname === "/v1/subscription_schedules") return Response.json(schedule);
    if (url.pathname === "/v1/subscription_schedules/sub_sched_fixture" && body) {
      assert.equal(body.get("phases[0][end_date]"), String(end));
      assert.equal(body.get("phases[1][items][0][price]"), "price_betterbase");
      assert.equal(body.get("phases[1][items][1][price]"), "price_bettertokens");
      assert.equal(body.get("proration_behavior"), "none");
      return Response.json(schedule);
    }
    if (url.pathname === "/v1/billing_portal/sessions" && body) {
      assert.equal(body.get("customer"), "cus_agent_fixture");
      return Response.json({ url: "https://billing.stripe.com/p/session/test" });
    }
    assert.fail("Unexpected fixture request: " + url.pathname);
  });
  const back = new URL("https://developers.supercardash.com/billing?status=checkout-return");
  incorrectPrice = true;
  await assert.rejects(startAgentCheckout(user, good, back), /do not match/);
  incorrectPrice = false;
  const [first, retry] = await Promise.all([startAgentCheckout(user, good, back), startAgentCheckout(user, good, back)]);
  assert.ok(hostedSessionExpired);
  assert.equal(first, "cs_test_fixture_secret_stub");
  assert.equal(first, retry);
  assert.equal(checkoutCount, 1);
  const account = await getAgentBillingAccount(user.id);
  assert.ok(account.workspace);
  assert.equal(account.plan, null);
  assert.ok(checkout);
  const completed = checkout as CheckoutFixture;
  completed.status = "complete";
  completed.subscription = "sub_agent_fixture";
  assert.equal(await startAgentCheckout(user, good, back), null);
  const subscription: AgentStripeSubscription = {
    id: "sub_agent_fixture", customer: "cus_agent_fixture", status: "active", livemode: false,
    metadata: { supercarDashAgentBilling: "1", supercarDashOrganizationId: account.workspace.id, supercarDashEnvironment: "test" },
    items: { data: [
      { price: { id: "price_goodtokens" }, current_period_start: start, current_period_end: end },
      { price: { id: "price_goodbase" }, current_period_start: start, current_period_end: end },
    ] },
  };
  const result = await reconcileEnterpriseBillingEvent({
    id: "evt_fixture", type: "customer.subscription.updated", created: now,
    data: { object: subscription },
  });
  assert.equal(result?.applied, true);
  const active = await getAgentBillingAccount(user.id);
  assert.equal(active.plan?.id, "good");
  assert.equal(active.active, true);
  assert.equal((await getAgentBillingAccount(other.id)).workspace, null);
  await assert.rejects(openAgentBillingPortal(other.id, back), /No paid billing account/);
  assert.equal(await openAgentBillingPortal(user.id, back), "https://billing.stripe.com/p/session/test");

  const organizationId = account.workspace.id;
  const sample = await prisma.enterpriseEnquiryDatasetRevision.findFirstOrThrow({ where: { organizationId, classification: "SAMPLE" } });
  const real = await prisma.enterpriseEnquiryDatasetRevision.create({ data: {
    organizationId, classification: "CUSTOMER", sourceReference: "Fixture", name: "Fixture", checksum: randomUUID(), recordCount: 1, records: [{}],
  } });
  const conversation = (datasetRevisionId: string) => prisma.enterpriseEnquiryConversation.create({
    data: { organizationId, datasetRevisionId, creatorUserId: user.id, title: "Fixture", vehicle: {} },
  });
  const sampleConversation = await conversation(sample.id);
  const realConversation = await conversation(real.id);
  const row = {
    id: randomUUID(), organizationId, conversationId: realConversation.id, actorCredentialId: null, totalTokens: 321,
    siteAdminRun: false, status: "COMPLETED", createdAt: new Date(), completedAt: new Date(),
  };
  await prisma.$transaction(async (tx) => {
    assert.equal(await recordAgentMeterEvent(tx, { ...row, conversationId: sampleConversation.id }), false);
    assert.equal(await recordAgentMeterEvent(tx, { ...row, siteAdminRun: true }), false);
    assert.equal(await recordAgentMeterEvent(tx, { ...row, actorCredentialId: "test-key" }), false);
    assert.equal(await recordAgentMeterEvent(tx, { ...row, status: "FAILED" }), false);
    assert.equal(await recordAgentMeterEvent(tx, row), true);
  });
  await Promise.all([deliverAgentMeterEvent("agent-token-" + row.id), deliverAgentMeterEvent("agent-token-" + row.id)]);
  assert.equal(meterCount, 1);
  assert.equal((await getAgentUsage(user.id, active, null)).billed, 321);
  await scheduleAgentUpgrade(user.id, better);
  assert.equal((await getAgentBillingAccount(user.id)).plan?.id, "good");

});
