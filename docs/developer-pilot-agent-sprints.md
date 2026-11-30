# Developer Pilot Agent — Reconciled Sprint Plan

Status: Sprint 1 implemented, 2026-11-30. The public worked example remains explicitly synthetic. No live LLM provider or credential is configured, so this sprint does not describe deterministic planning as a live AI run.

## Reusable platform

- Organization membership, roles, tenant isolation, entitlements, quotas, audit events, and reveal-once API credentials.
- Bounded JSON preview, row-level validation, persistent recovery cases, approval fingerprints, internal drafts, manual handoffs, and partner-reported outcomes.
- Public VIN resolution, deterministic application/configuration/inventory checks, developer-subdomain sessions, and the existing Integration Center.
- Idempotent enterprise batch runs and one-query on-demand pilot measurement.

## Blocking gaps found

- No LLM SDK, provider adapter, model credential, agent-run model, clarification-answer model, cancellation control, or token/tool/cost ledger exists.
- The planner previously ignored the requested component, accepted missing year, inferred quantity from inventory, and could select the first vehicle application.
- Recovery cases do not yet preserve the original request, evidence versions, agent activity, candidate set, or clarification history as first-class records.
- Trial access still assumes an existing organization, and cohort imports require a formal active pilot protocol.
- Outcome storage is still one terminal row rather than an append-only commercial lifecycle.

## Sprint sequence

1. **Safe planning contract — complete.** Require explicit component identity in requests and applications, require year and unit quantity before fitment, derive quote packages from packaging data, reject component cross-matches, and stop on ambiguous products.
2. **Bounded live agent run.** Add a provider-neutral server adapter and durable organization-scoped run with strict model, token, tool, duration, concurrency, and spend limits. Use the model only to interpret untrusted enquiry text and choose approved read tools; deterministic policy owns fitment, inventory, and approval.
3. **Clarification and resume.** Persist original inputs, versions, actual tool activity, questions, answers, candidates, and run checkpoints in one case. Material input changes invalidate stale approval.
4. **Prospect onboarding and private trial.** Create an explicit trial-request/onboarding route, allow small non-cohort cases without a pilot protocol, add CSV mapping, retention visibility, and deletion controls.
5. **Unified workspace and portal hierarchy.** Organize Try it, Workspace, and API docs; preserve compatible URLs and existing administration while giving each case progressive evidence disclosure.
6. **Capability results and lifecycle outcomes.** Report processed/resolved/clarification/unsupported cases, reviewed correctness, time to reviewable result, and measured model/tool cost. Replace the single terminal outcome with an append-only order/install/return/correction lifecycle.

## Sprint 1 acceptance

The same deterministic planner used by preview and persistence now requires exact normalized component agreement. Brake-pad demand cannot resolve to an air-filter application. Missing year, component, or quantity yields a clarification. Quote quantity is packages required to cover requested units using explicit `unitsPerPackage`; insufficient package inventory fails closed. Multiple qualifying product references yield clarification instead of array-order selection.
