# SupercarDash B2B Developer Platform — Sprint 8

Sprint 8 adds an isolated enterprise subscription mapping and deterministic reconciliation. It does not change consumer deposits, marketplace payments, fulfillment, authentication, or production Stripe secrets.

## Billing isolation

- `EnterpriseBillingSubscription` maps one Stripe customer/subscription to one organization environment. It has no relation to consumer payment or fulfillment records.
- The existing verified and idempotent Stripe webhook entry point delegates only `customer.subscription.*` events to the enterprise billing module.
- Provider events older than the durable subscription state are ignored. Conflicting organization metadata fails closed.
- The developer console exposes plan, environment, provider status, period end, cancellation state, and overage mode without exposing provider identifiers.

## Commercial gate

Provider payment status is necessary but insufficient for API access. A plan must also pass unit-cost, data-rights, quality, and buyer-demand validation. Until then, reconciled entitlements and quotas remain suspended and overage remains `BLOCK`.

Validated plan codes are an explicit server-side deployment configuration. An absent configuration activates nothing. This sprint does not create checkout sessions or subscriptions and does not apply the migration to a live database.

## Usage and overage

Pilot plans use hard monthly limits. The pure overage policy permits metered units only when a future plan explicitly selects `METERED` and the commercial gate has passed. Usage remains aggregated in the existing bounded buckets; there is no per-request invoice row, polling loop, or background worker.

## Good, Better, and Best workspace subscriptions

Workspace subscriptions reuse the Stripe platform account and signed subscription webhook. Production API access follows the commercial gate above. The existing Parts Inquiries shadow statement still opens by organization from the developer console.

1. Configure a sum meter with `stripe_customer_id` and `value` payload fields. Each meter unit is one token. Configure monthly USD base prices in cents (14900, 27900, 44900) and monthly USD metered prices in cents per token (0.007737, 0.003888, 0.002628). All three usage prices should use the same meter, with per-unit billing and no quantity transformation. Checkout verifies these prices against `agent-pilot-plans.ts` before opening.
2. Configure the Stripe Customer Portal for invoices, payment methods, and cancellation at period end. Workspace upgrades are scheduled in the application and apply at renewal. Test the upgrade and cancellation paths together in Stripe test mode.
3. Use the matching Stripe price, meter, event, and portal IDs from `.env.example`. Set `STRIPE_PUBLISHABLE_KEY` to the same Stripe account and mode as the existing server secret key so the selected plan can open embedded Checkout. Configure `CRON_SECRET`, the Stripe webhook signing secret, and subscription create, update, and delete events on the existing webhook destination. Check the webhook address and test with test-mode Stripe credentials before setting `AGENT_BILLING_ENABLED=true` in production.
4. Confirm company-data provider approval and capacity for the launch workspaces. Successful company-data inquiries with confirmed token usage are eligible. Sample runs, free consumer activity, admin runs, failed runs, and test API credentials are excluded. Each eligible run queues one durable meter event. Check pending and review records with the audit route `agent.billing.tokens`, plus any asynchronous meter errors reported by Stripe, when reconciling invoices. The recovery cron routes uncertain deliveries older than 23 hours to manual review to avoid duplicate charges.
