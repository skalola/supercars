# Demand Recovery Agent — Batch 1 Reuse and Gap Assessment

Status: implemented bounded demonstration, 2026-11-30. This batch adds no schema, external action, private-record access, supplier claim, or AI-generated fitment fact.

## Reusable foundations verified

| Capability | Reuse | Batch 1 decision |
| --- | --- | --- |
| Vehicle resolution | Unified make/model and NHTSA VIN resolution with evidence and explicit unknowns | Reuse; VIN identity is not treated as current configuration |
| Vehicle lifecycle | Owner-scoped service, modification, document, and workspace projections | Reuse later only through explicit enterprise vehicle grants |
| Parts and fitment | Taxonomy, catalog, four-state fitment policy, offer adapters, and cached availability | Reuse structured checks; never replace application evidence with AI confidence |
| Mechanic and maintenance | Evidence-gated recommendation and abstention policies | Reuse for inspection questions and companion-service checks |
| Enterprise access | Organizations, memberships, reveal-once keys, scopes, entitlements, quotas, and audit | Reuse for authorized prospect imports and measured pilots |
| Fulfillment and admin | Draft/approval patterns, transaction records, reconciliation, and administrative review | Reuse after approval rules are configured; no execution in Batch 1 |

## Material gaps

- No durable unresolved-request case, clarification, candidate, decision, or outcome model yet.
- No authorized partner application/supersession importer for this workflow.
- No normalized inventory, delivery-constraint, cancellation, return, or confirmed-installation feedback contract tied to recovery cases.
- Private vehicle history requires a purpose-bound enterprise grant and a minimal projection; matching VINs must never grant access.
- Pilot measurement must separate opportunities, reviewed decisions, completed transactions, and incremental contribution against a controlled baseline.
- Commercial use still depends on written rights for supplier catalogs, OEM application data, and any branded materials.

## Working bounded decision

The public developer landing page contains a deterministic worked example using the existing permitted Ferrari VIN fixture and an explicitly synthetic component/application fixture. With factory VIN identity alone, the decision abstains and asks whether the factory airbox remains installed. When a synthetic reviewed history fact confirms that configuration, the system prepares a two-item draft for human review. It supplies no part number, price, availability, ROI, or external commitment.

The same pure decision policy is unit tested for fail-closed behavior and demonstrates the planned controlled comparison: factory identity alone versus factory identity plus confirmed current configuration.

## Next batch

Define bounded partner-data contracts for unresolved requests, vehicle context, approved applications/supersessions, inventory constraints, and outcomes. Add an authorized small-file import with validation, tenant isolation, dry-run preview, and no automatic external actions.

## Batch 2 completion

The Integration Center now provides an authenticated, organization-scoped JSON dry run for up to 100 records or 128 KiB. It validates unresolved requests, application/supersession references, inventory constraints, and outcomes. It returns only a preview summary and validation issues: no imported data is persisted, no private history is dereferenced, and no workflow or external action runs. Embedded owner history and documents fail validation.

## Batch 3 completion

Valid dry runs now produce isolated recovery-case previews. The deterministic planner requires resolved make/model context, production-year coverage, matching configuration conditions, reviewed application evidence, and inventory checked within 24 hours. It returns precise clarification, unsupported, refresh-required, unavailable, or ready-for-approval states. The only proposed action is preparing a draft quote; approval remains required and execution remains blocked. Cases and approvals are not persisted in this batch.

## Batch 4 completion

Valid review outputs can be persisted as organization-isolated recovery cases without storing uploaded owner history or documents. Approval decisions are append-only, actor-attributed, and recorded with an action fingerprint plus an enterprise audit event. Only active organization owners, administrators, and explicit approvers may decide a case; developer members remain import users without approval authority. Approval records preserve `executionStatus: BLOCKED`; this batch cannot send messages, create quotes, place orders, or invoke external systems.

## Batch 5 completion

Approved cases accept one immutable, organization-scoped, partner-reported pilot outcome. Revenue attribution is optional, currency-specific, and accepted only for purchased outcomes. The Integration Center exposes 7-, 30-, and 90-day pilot measurements through one on-demand aggregate query; it does not poll or query until requested. Outcome recording and measurement remain audit-backed and cannot execute quotes, messages, orders, or webhooks.

## Batch 6 completion

An approved case can produce one organization-isolated internal draft only when the approved action fingerprint still matches, reviewed application evidence is present, explicit unit pricing is available, and inventory is no more than 24 hours old. The draft expires with the inventory evidence and remains `executionStatus: BLOCKED`. It cannot send a quote, contact a customer, reserve inventory, create an order, or call a webhook.

## Batch 7 completion

Internal drafts now support explicit release authorization and cancellation through organization-scoped idempotency keys. Release authorization fails after draft expiry, repeated matching decisions are safe replays, and conflicting reuse is rejected. Every decision is actor-attributed and audited. `RELEASE_AUTHORIZED` is an internal state only: customer delivery, messaging, webhooks, inventory reservation, ordering, and payments remain disabled.

## Batch 8 completion

Release-authorized drafts can now produce one immutable, organization-isolated manual handoff package. The JSON artifact contains only the reviewed quote fields and evidence references, carries a SHA-256 integrity hash, is protected by an organization-scoped idempotency key, and cannot be created after expiration. Package creation is actor-attributed and audited. It remains a manual download: customer delivery, email, webhooks, inventory reservation, ordering, and payments are not invoked.

## Batch 9 completion

Authorized imports now accept explicit partner-assigned `BASELINE` and `ASSISTED` pilot cohorts, while each case records whether its decision used factory identity alone or confirmed configuration. Purchased outcomes may include partner-reported completed contribution separately from revenue. The existing on-demand, single-query report now separates cohort cases, completed outcomes, purchases, and currency-specific contribution per 1,000 eligible cases. Comparisons remain descriptive, require at least 30 completed outcomes per cohort before controlled review, and explicitly state that causality is not established.

## Batch 10 completion

Each organization can now define one audited recovery-pilot protocol with a bounded product family, eligibility definition, partner-assigned cohort method, start and end dates, and a minimum completed-outcome threshold. The protocol follows an explicit `DRAFT` → `READY` → `CLOSED` lifecycle. The existing single-query report reads its threshold and refuses controlled-review readiness while the protocol is absent or still draft. Protocol changes do not activate billing, credentials, entitlements, adapters, external delivery, or execution.

## Batch 11 completion

Cohort-assigned recovery cases are now durably bound to the organization's ready, in-window pilot protocol. Case saving fails closed when the protocol is missing, draft, closed, scheduled, or expired. Once assigned, a case cannot switch cohorts, remove its cohort, or move to another protocol through re-import. Assignments are audited, and controlled comparison metrics count only cases and outcomes bound to the current protocol. These bounded checks run only during explicit case persistence; no polling or background workload was added.

## Batch 12 completion

The existing partner-reported outcome contract now distinguishes confirmed installation, return, and incorrect fitment. The same single on-demand aggregate reports those quality outcomes, observed fitment success using only installed and explicitly incorrect-fitment records, and average elapsed review time from case creation to approval decision. Cohort comparisons expose the quality counts without converting them into an accuracy or causal claim. No schema, polling, background workload, or external execution was added.
