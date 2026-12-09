import "server-only";
import { agentPilotPlans, type AgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { stripeConnectRequest } from "@/lib/payments/stripe-connect";

export const agentBillingMetadata = "supercarDashAgentBilling";
export const agentPlanCode = (plan: AgentPilotPlan) => "AGENT_" + plan.id.toUpperCase();
export const isAgentPlanCode = (code: unknown) => agentPilotPlans.some((plan) => agentPlanCode(plan) === code);
export const stripeDate = (seconds?: number) => seconds && Number.isFinite(seconds) ? new Date(seconds * 1_000) : null;

export function agentBillingMode() {
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  if (process.env.VERCEL_ENV === "production") return /^(sk|rk)_live_/.test(key) ? "live" : null;
  if (/^(sk|rk)_test_/.test(key)) return "test";
  return null;
}

export function agentCheckoutPublishableKey() {
  const mode = agentBillingMode();
  const key = process.env.STRIPE_PUBLISHABLE_KEY?.trim() ?? "";
  return mode && /^pk_(live|test)_[a-zA-Z0-9]+$/.test(key) && key.startsWith(`pk_${mode}_`) ? key : null;
}

export function agentStripePrices(plan: AgentPilotPlan) {
  const prefix = agentPlanCode(plan);
  const base = process.env[prefix + "_STRIPE_BASE_PRICE_ID"]?.trim() ?? "";
  const usage = process.env[prefix + "_STRIPE_TOKEN_PRICE_ID"]?.trim() ?? "";
  return /^price_[a-zA-Z0-9]+$/.test(base) && /^price_[a-zA-Z0-9]+$/.test(usage) && base !== usage
    ? { base, usage } : null;
}

export function agentStripeConfig() {
  const mode = agentBillingMode();
  const meter = process.env.AGENT_STRIPE_METER_ID?.trim() ?? "";
  const eventName = process.env.AGENT_STRIPE_METER_EVENT?.trim() ?? "";
  const portalConfiguration = process.env.AGENT_STRIPE_PORTAL_CONFIGURATION_ID?.trim() ?? "";
  const planPrices = agentPilotPlans.flatMap((plan) => {
    const prices = agentStripePrices(plan);
    return prices ? [{ plan, ...prices }] : [];
  });
  const distinctPrices = new Set(planPrices.flatMap(({ base, usage }) => [base, usage]));
  if (!mode || !/^mtr_[a-zA-Z0-9]+$/.test(meter) || !/^[a-zA-Z0-9_]{1,100}$/.test(eventName) ||
    !/^bpc_[a-zA-Z0-9]+$/.test(portalConfiguration) || distinctPrices.size !== agentPilotPlans.length * 2) return null;
  return { mode, meter, eventName, portalConfiguration, planPrices };
}

export function agentCheckoutEnabled() {
  return process.env.AGENT_BILLING_ENABLED === "true" && !!process.env.CRON_SECRET && !!agentStripeConfig();
}

export type AgentStripeSubscription = {
  id: string;
  customer: string;
  status: string;
  livemode: boolean;
  metadata?: Record<string, string>;
  cancel_at_period_end?: boolean;
  cancel_at?: number | null;
  current_period_start?: number;
  current_period_end?: number;
  schedule?: string | null;
  items: { data: Array<{ price: { id: string }; current_period_start?: number; current_period_end?: number }> };
};

type StripePrice = {
  active: boolean;
  livemode: boolean;
  currency: string;
  billing_scheme: string;
  unit_amount_decimal: string | null;
  transform_quantity: unknown;
  recurring?: { interval: string; interval_count: number; usage_type: string; meter?: string | null };
};

export function stripeAgentRequest<T>(path: string, body?: URLSearchParams, idempotencyKey?: string) {
  return stripeConnectRequest<T>(path, { method: body ? "POST" : "GET", body, idempotencyKey, apiVersion: "2026-11-18.endive", signal: AbortSignal.timeout(5000) });
}

export function matchStripePlan(subscription: AgentStripeSubscription) {
  const items = subscription.items.data;
  if (items.length !== 2) return null;
  return agentStripeConfig()?.planPrices.find(({ base, usage }) =>
    items.some(({ price }) => price.id === base) && items.some(({ price }) => price.id === usage)) ?? null;
}

export async function verifyAgentStripePrices(plan: AgentPilotPlan) {
  const config = agentStripeConfig();
  const pair = config?.planPrices.find((entry) => entry.plan.id === plan.id);
  if (!config || !pair) throw new Error("Stripe pricing is unavailable.");

  const [base, usage, meter] = await Promise.all([
    stripeAgentRequest<StripePrice>("/prices/" + pair.base),
    stripeAgentRequest<StripePrice>("/prices/" + pair.usage),
    stripeAgentRequest<{ status: string; event_name: string; default_aggregation: { formula: string }; customer_mapping: { type: string; event_payload_key: string }; value_settings: { event_payload_key: string } }>("/billing/meters/" + config.meter),
  ]);
  const valid = (price: StripePrice) => price.active && price.livemode === (config.mode === "live") &&
    price.currency === "usd" && price.billing_scheme === "per_unit" && !price.transform_quantity &&
    price.recurring?.interval === "month" && price.recurring.interval_count === 1;
  if (!valid(base) || !valid(usage) || base.recurring?.usage_type !== "licensed" ||
    usage.recurring?.usage_type !== "metered" || usage.recurring.meter !== config.meter ||
    Number(base.unit_amount_decimal) !== plan.monthlyFeeUsd * 100 ||
    Number(usage.unit_amount_decimal) !== plan.tokenRateCentsPerMillion / 1_000_000 ||
    meter.status !== "active" || meter.event_name !== config.eventName || meter.default_aggregation.formula !== "sum" ||
    meter.customer_mapping.type !== "by_id" || meter.customer_mapping.event_payload_key !== "stripe_customer_id" ||
    meter.value_settings.event_payload_key !== "value") throw new Error("Stripe prices or meter do not match the published plan.");
  return pair;
}
