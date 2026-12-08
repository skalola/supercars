import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { evaluateEnterpriseBillingGate } from "@/modules/enterprise-billing/domain/commercial-gate";
import { evaluateEnterpriseOverage } from "@/modules/enterprise-billing/domain/overage";
import { getEnterprisePlan } from "@/modules/enterprise-billing/domain/plans";
import { deriveBillingReconciliation, mapStripeSubscriptionStatus, shouldApplyProviderEvent } from "@/modules/enterprise-billing/domain/reconciliation";

const validation = { unitCostValidated: true, dataRightsValidated: true, qualityValidated: true, buyerDemandValidated: true };

test("enterprise billing requires every commercial validation gate", () => {
  assert.deepEqual(evaluateEnterpriseBillingGate(validation), { allowed: true });
  assert.deepEqual(evaluateEnterpriseBillingGate({ ...validation, dataRightsValidated: false }), { allowed: false, code: "COMMERCIAL_VALIDATION_INCOMPLETE", missing: ["dataRightsValidated"] });
});

test("pilot plans hard-block overage by default", () => {
  assert.equal(getEnterprisePlan("PILOT_MANUFACTURER").overageMode, "BLOCK");
  assert.deepEqual(evaluateEnterpriseOverage({ requestCount: 101, requestLimit: 100, overageMode: "BLOCK", commercialGatePassed: true }), { allowed: false, billableUnits: 0, code: "HARD_LIMIT_REACHED" });
});

test("metered overage cannot activate before commercial validation", () => {
  assert.equal(evaluateEnterpriseOverage({ requestCount: 110, requestLimit: 100, overageMode: "METERED", commercialGatePassed: false }).code, "HARD_LIMIT_REACHED");
  assert.deepEqual(evaluateEnterpriseOverage({ requestCount: 110, requestLimit: 100, overageMode: "METERED", commercialGatePassed: true }), { allowed: true, billableUnits: 10, code: "METERED_OVERAGE" });
});

test("subscription reconciliation suspends entitlements unless provider and commercial gates pass", () => {
  const plan = getEnterprisePlan("PILOT_MANUFACTURER");
  const snapshot = { organizationId: "org", environment: "live" as const, providerCustomerId: "cus_test", providerSubscriptionId: "sub_test", providerPriceId: "price_test", planCode: plan.code, status: "ACTIVE" as const, currentPeriodStart: null, currentPeriodEnd: null, cancelAtPeriodEnd: false, providerEventId: "evt_2", providerEventAt: new Date("2026-01-02") };
  assert.equal(deriveBillingReconciliation({ snapshot, plan, commercialGatePassed: false }).entitlementStatus, "SUSPENDED");
  assert.equal(deriveBillingReconciliation({ snapshot, plan, commercialGatePassed: true }).entitlementStatus, "ACTIVE");
});

test("provider events reconcile conservatively and cannot move state backward", () => {
  assert.equal(mapStripeSubscriptionStatus("unpaid"), "INCOMPLETE");
  assert.equal(mapStripeSubscriptionStatus("past_due"), "PAST_DUE");
  assert.equal(shouldApplyProviderEvent(new Date("2026-01-02"), new Date("2026-01-01")), false);
  assert.equal(shouldApplyProviderEvent(new Date("2026-01-02"), new Date("2026-01-02")), true);
  assert.equal(shouldApplyProviderEvent(new Date("2026-01-02"), new Date("2026-01-03")), true);
});

test("enterprise billing persistence is isolated from consumer payment tables", () => {
  const schema = readFileSync(resolve("prisma/schema.prisma"), "utf8");
  const migration = readFileSync(resolve("prisma/migrations/20261129210000_add_enterprise_billing_subscription/migration.sql"), "utf8");
  assert.match(schema, /model EnterpriseBillingSubscription/);
  assert.match(migration, /CREATE TABLE "EnterpriseBillingSubscription"/);
  assert.doesNotMatch(migration, /ALTER TABLE "(?:Payment|Fulfillment|UserPart|SellerPayment)/);
  assert.doesNotMatch(migration, /DROP TABLE|DROP COLUMN/);
});
