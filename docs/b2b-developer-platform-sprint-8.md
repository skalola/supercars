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
