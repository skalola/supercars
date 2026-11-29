# SupercarDash B2B Developer Platform — Sprint 0 Audit

Status: accepted implementation baseline, 2026-11-29. This translates the commercial brief into an incremental plan. It does not authorize a production migration, paid plan, private vehicle-data exposure, third-party import, or accuracy claim.

The intelligence contracts remain governed by [`automotive-intelligence-platform-architecture.md`](automotive-intelligence-platform-architecture.md). Source-rights gates remain governed by [`mechanic-intelligence-source-assessment.md`](mechanic-intelligence-source-assessment.md).

## Executive decision

Build the developer platform as another delivery surface of the existing modular monolith. Consumer pages, manufacturer subdomains, the developer portal, admin tools, and `/api/v1` must call the same application services and privacy-safe projections. Do not build a second intelligence engine, database, authentication system, manufacturer app, or supplier catalog.

The first commercial release is a measured sandbox. Prospects can evaluate permitted synthetic or public fixtures, evidence, abstentions, outcomes, and integration cost without reading private owner data or triggering unbounded supplier and AI work.

## Current capability inventory

| Capability | Status | Reusable implementation | Required work |
| --- | --- | --- | --- |
| Manufacturer catalog API | Implemented/public | `/api/v1/manufacturers/{makeSlug}/catalog`, catalog projection and public cache | OpenAPI and compatibility fixtures |
| Enterprise authentication | Contract implemented | strict bearer format, hashed secrets, constant-time verification, expiry, scopes, make restrictions and sanitized audit projection | durable organizations, keys, rotation/revocation and last-used state |
| Vehicle/model workspace | Implemented foundation | shared model/VIN workspace, public/private queries and presentation modules | stable enterprise resolution contract |
| VIN decoding | Implemented foundation | NHTSA lookup, normalization, validation and rate limiting | provider/version evidence, safe cache and ambiguity contract |
| Maintenance/service | Partial/strong | rules, due calculations, service projections and mechanic safety policy | configuration, evidence envelope, history revision and benchmarks |
| Parts and fitment | Partial/strong | taxonomy, applicability, provider waterfall, offer caching, locks and affiliate attribution | four-state fitment API, interchange evidence and rights projection |
| Market intelligence | Implemented foundation | precomputed summaries and cache isolation | tenant-safe API contract and source disclosure |
| Manufacturer sites | Implemented foundation | configured hostnames, shared sessions and navigation | tenant configuration, authorized branding and pilot controls |
| Consumer identity | Implemented | credential/Google login and Prisma sessions | reuse for portal users, not API credentials |
| Stripe | Consumer implementation | checkout, Connect policies and webhook idempotency | isolated enterprise subscriptions and entitlements |
| Developer portal | Missing | shared site shell/design only | partner paths, playground, docs, console, usage, benchmark and billing |
| Usage/quota control | Missing | observability and DB-usage patterns | preflight quotas, hourly buckets and cost attribution |
| Benchmark engine | Missing | pure domain contracts and unit fixtures | versioned scenarios, runner, metrics and summaries |
| Batch processing | Missing | bounded script patterns | only after proven demand; no new queue initially |

The environment-backed API client repository is a safe prototype, not a production control plane.

## Reuse map and module boundaries

```text
supercardash.com | maker hosts | developers.* | api.* | admin
        -> shared application services
vehicle resolution | lifecycle | maintenance | mechanic | fitment | parts | market
        -> domain policies
authorization | evidence | applicability | abstention | recommendation | entitlements
        -> Prisma/Neon | provider adapters | Stripe | storage | caches
```

Additive bounded modules:

- `enterprise-access`: organizations, memberships, credentials, scopes, grants and audit policy.
- `developer-platform`: sandbox projects, saved requests, partner profiles and portal projections.
- `intelligence-orchestration`: composes existing vehicle, service, mechanic, parts and market use cases.
- `benchmarking`: scenarios, expected decisions, runs, metrics and comparison projections.
- `api-commercials`: plans, entitlements, quota decisions, aggregate usage and enterprise Stripe mapping.

These modules may depend on shared domain contracts, but may not reach into React components or copy consumer calculations. Routes validate transport input, authenticate, enforce entitlement/quota, invoke one use case, record bounded usage, and project a versioned response.

## Commercial API contract

Authenticated responses use a stable envelope containing `requestId`, `apiVersion`, typed `data`, evidence, warnings, unresolved attributes, and operation usage. Errors expose a stable code, safe message, request ID, optional field issues, and retryability. They never include credentials, provider payloads, private evidence, SQL, or stacks. Mutations require idempotency keys; lists use bounded cursor pagination.

Initial endpoint order:

1. `POST /api/v1/vehicles/resolve`
2. `POST /api/v1/fitment/evaluate`
3. `POST /api/v1/intelligence/service`
4. `POST /api/v1/intelligence/parts`
5. `POST /api/v1/intelligence/mechanic`
6. authorized history only after grant and transfer privacy are proven

The existing public manufacturer catalog remains compatible. New endpoints call the same application contracts as model and VIN pages.

## Tenant, authorization and privacy

- Portal users reuse existing sessions through organization membership; API clients use reveal-once hashed environment-specific credentials.
- Scopes authorize an operation; entitlements authorize commercial availability; quotas authorize current consumption. All three must pass.
- Manufacturer restrictions and tenant identity are explicit repository inputs.
- Private vehicle history additionally requires a current purpose-bound vehicle grant. `vehicle:read` alone is insufficient.
- Ownership transfer never transfers prior-owner documents, contacts, notes, costs, or private findings.
- Public/shared caches contain no tenant grants, owner identity, private history, or personalized result.
- Audit events contain identifiers and policy outcomes, not secrets or private payloads.

## Minimal additive data plan

Do not add schema during Sprint 0. Validate fixtures and queries first. The first migration should be limited to organization/membership, API credential, entitlement/quota, hourly usage bucket, security audit event, sandbox project, benchmark definition/run, and an enterprise billing mapping isolated from consumer payment rows.

Persist detailed benchmark output only when review requires it. Do not create one database row for every cheap API request.

## Developer portal composition

The portal reuses the site shell but owns focused modules: landing and partner path, playground, benchmark lab, buyer-input ROI calculator, versioned documentation, organization/key console, aggregate usage dashboard, enterprise pricing/billing, and integration center. Partner pages configure content and fixtures; they do not fork the platform.

Manufacturer pilots emphasize ownership and white-label experiences. Part makers emphasize applicability and feeds. Retailers emphasize discovery and conversion. Service/software platforms emphasize maintenance, mechanic and lifecycle integrations.

## Benchmark and commercial gate

Create versioned permitted fixtures before authenticated intelligence. Cover exact, ambiguous, unsupported and conflicting resolution; complete and incomplete history; stock and modified configurations; all four fitment outcomes; verified and misleading identifiers; and abstentions.

Runs record correctness, false-action rate, abstention, evidence coverage, top-k relevance, p50/p95 latency, queries, transferred rows, provider calls, cache hits, AI tokens and estimated cost. ROI uses buyer inputs and measured results; it cannot claim savings, accuracy or revenue lift without buyer-controlled validation.

## Cost and infrastructure policy

- Keep Next.js, Prisma, Neon and Vercel. No microservice, graph database, Redis, queue or second deployment for the first pilot.
- Enforce entitlement and quota before database-heavy, supplier or AI work.
- Use long caches for reviewed public knowledge, revision-keyed caches for personalized intelligence, and short independent offer caches.
- Aggregate cheap usage into hourly buckets; individually record only security-significant or expensive operations.
- Use bounded selects, cursor pagination, request memoization and provider locks. No client polling.
- AI explains an already-determined structured result; it cannot create technical, pricing or entitlement facts.
- Add asynchronous batch infrastructure only when measured workload exceeds bounded execution.

## Licensing and branding gates

NHTSA public data can support initial permitted resolution and safety fixtures with provenance and terms review. Reviewed permissive engineering concepts may support generic cases. OBDb material stays attributed and separable until share-alike and commercial-contact obligations are resolved.

ACES/PIES, MOTOR, manufacturer procedures, OEM configuration, supplier catalogs, branded assets and white-label claims remain blocked until written rights permit storage, transformation, display, API delivery and the intended channel. Maker subdomains remain labeled independent unless authorized.

## Ordered delivery sprints

### Sprint 0 — Audit and contracts

Accept this reuse map, module ownership, API/privacy boundaries and cost policy. Preserve public catalog and enterprise-auth contracts.

### Sprint 1 — Benchmark foundation

Add framework-free scenario/result contracts and a deterministic local runner. Seed permitted resolution, maintenance and fitment fixtures. Emit accuracy, abstention, evidence, latency and cost metrics without persistence.

### Sprint 2 — Unified vehicle resolution

Adapt make/model and NHTSA VIN resolution to one evidence-backed contract with provider version, ambiguity, unresolved attributes, safe caching and rate limits.

### Sprint 3 — Enterprise control plane

Add organizations, memberships, durable keys, scopes, entitlements, quotas and audit events with reveal-once creation, rotation, revocation and tenant-isolation tests.

### Sprint 4 — First commercial APIs

Publish resolve and fitment endpoints with common envelope, OpenAPI examples, request IDs, idempotency policy and aggregate metering.

### Sprint 5 — Sandbox developer portal

Deliver partner selection, docs, playground, console and usage views. Restrict test keys to permitted fixtures and low quotas.

### Sprint 6 — Service, mechanic and parts evaluation

Expose deterministic orchestration after evidence and benchmark gates pass. Add comparison views and downloadable summaries.

### Sprint 7 — Pilot evaluation

Add buyer-input ROI formulas and configure one independent manufacturer demo and one supplier/retailer path.

### Sprint 8 — Enterprise billing

Add isolated Stripe subscriptions, reconciliation, entitlements and tested overage behavior only after cost, rights, quality and demand are validated.

### Sprint 9 — Batch and integration center

Add bounded batch processing, checkpointed adapter status and webhooks only for validated workflows.

## Regression gate

- Credentials/Google login, persistence and maker subdomains pass.
- Public clubs and invite-only meet pages remain public; participation controls remain enforced.
- Account, organization, owner and vehicle data remain isolated.
- Admin, garage, model/VIN workspace, parts, market, commerce and affiliate flows remain intact.
- Contract, tenant, scope, grant, quota, privacy and cache tests fail closed.
- Production build and relevant unit/browser suites pass.
- Query, transfer, provider, Vercel and AI cost do not regress without a measured decision.

## Sprint 0 acceptance

Sprint 0 is complete when this document is committed, required decisions are contract-tested, and the existing unit suite and production build pass. Sprint 1 is the framework-free benchmark foundation. No production schema or secrets change in Sprint 0.
