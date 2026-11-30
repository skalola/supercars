# Developer Pilot Agent — Reconciled Sprint Plan

Status: Sprints 1–3 implemented, 2026-11-30. The public worked example remains explicitly synthetic. The live Groq runtime fails explicitly as `PROVIDER_NOT_CONFIGURED` until `GROQ_API_KEY` is configured; deterministic planning is never presented as a live AI run.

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
2. **Bounded live agent run — complete.** A server-side Responses adapter uses strict, non-retained structured output; a durable organization-scoped run records idempotency, interpretation, result, token/tool usage, estimated cost, cancellation, and explicit failures. Per-run output/duration/tool limits and per-organization concurrency/daily-run/daily-spend limits are enforced. The model only extracts explicit demand details and selects approved read tools; deterministic policy owns validation, fitment, inventory, persistence, and approval. Provider credentials and pricing remain intentionally unconfigured.
3. **Groq workflow, clarification and resume — complete.** GPT-OSS performs sequential validated tool selection followed by a separate strict structured-result call. Original inputs, parent/child runs, actual usage, provider limits, evidence references, questions, and clarification answers are retained. Only clarification cases can resume, so a previously approvable action cannot be silently changed through this path.
4. **Prospect onboarding and private trial.** Create an explicit trial-request/onboarding route, allow small non-cohort cases without a pilot protocol, add CSV mapping, retention visibility, and deletion controls.
5. **Unified workspace and portal hierarchy.** Organize Try it, Workspace, and API docs; preserve compatible URLs and existing administration while giving each case progressive evidence disclosure.
6. **Capability results and lifecycle outcomes.** Report processed/resolved/clarification/unsupported cases, reviewed correctness, time to reviewable result, and measured model/tool cost. Replace the single terminal outcome with an append-only order/install/return/correction lifecycle.

## Sprint 1 acceptance

The same deterministic planner used by preview and persistence now requires exact normalized component agreement. Brake-pad demand cannot resolve to an air-filter application. Missing year, component, or quantity yields a clarification. Quote quantity is packages required to cover requested units using explicit `unitsPerPackage`; insufficient package inventory fails closed. Multiple qualifying product references yield clarification instead of array-order selection.

## Sprint 2 acceptance

Authenticated organization members can start one bounded enquiry run from the Integration Center. The idempotency key cannot be reused with different input, only one unresolved request is accepted per run, and a cooperative cancellation request is checked before case persistence. Model calls occur outside database transactions. Missing provider configuration is a durable, explicit failure; fixtures never stand in for the provider. Every successful result remains an approval-blocked deterministic recovery case, and no order, reservation, payment, message, or external execution is available.

## Groq pilot operations

Set `GROQ_API_KEY` only in the server deployment environment. `GROQ_MODEL` defaults to `openai/gpt-oss-20b`. Shared PostgreSQL reservations enforce one global active run, 20 provider-backed runs per UTC day, approximately 6,000 tokens per run, 7,000 reserved tokens per rolling minute, and 150,000 reserved tokens per UTC day, with tighter organization and user limits. Provider rate-limit headers are retained for administrator diagnostics and a lower reported token allowance blocks the next stage with a retry time.

Groq Zero Data Retention is an account-level setting. It has not been verified for this project and must not be described as enabled until an account administrator confirms it in the Groq console. The application sends only the enquiry and compact relevant evidence, excludes raw reasoning, and does not log the API key.
