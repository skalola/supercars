# SupercarDash Automotive Intelligence Platform

## Architecture and gap-analysis baseline

Status: proposed implementation baseline, derived from the repository on 2026-11-29. This document governs the next development phase. It does not authorize production migrations, pricing, third-party data ingestion, or exposure of private vehicle history.

The mechanic-domain P0 model map and safety rules are maintained in [`mechanic-intelligence-foundation-audit.md`](mechanic-intelligence-foundation-audit.md). Its authoritative-source assessment, licensing gates, PostgreSQL knowledge-graph plan, and bounded importer sequence are maintained in [`mechanic-intelligence-source-assessment.md`](mechanic-intelligence-source-assessment.md).

## Executive decision

SupercarDash should remain a Next.js modular monolith backed by Prisma and Neon Postgres. The consumer product, manufacturer experiences, and enterprise API should call the same application services and privacy-safe projections. Existing capabilities should be extracted and extended incrementally; they should not be rebuilt as a second enterprise stack.

The immediate product sequence is:

1. Establish measurable benchmark fixtures and stable intelligence contracts.
2. Unify make/model, VIN, and authorized lifetime vehicle resolution.
3. Add provenance-aware lifecycle events and mechanic knowledge.
4. Expose deterministic service, parts, and fitment intelligence through authenticated tenant-scoped APIs.
5. Add a sandbox developer trial, aggregated usage metering, and only then validate billing and white-label pilots.

No microservice, queue, vector database, second recommendation engine, or separate manufacturer application is justified today.

## Current-state architecture

```text
Browser / manufacturer hostname / API client
  -> Next.js pages, server actions, and route handlers
  -> application modules and legacy lib services
  -> deterministic policies, projections, and provider adapters
  -> shared Prisma client
  -> Neon Postgres

External providers
  -> NHTSA VIN decode
  -> eBay OAuth, taxonomy, Browse, and affiliate attribution
  -> Stripe payments and Connect
  -> model/catalog/image and market sources
  -> email, geocoding, and private/public object storage
```

The architecture is partially modular. Newer vehicle, ownership, service, media, document, parts-catalog, and enterprise boundaries use `domain`, `application`, `infrastructure`, and `presentation` layers under `modules/`. Older behavior still lives in `lib/`, server actions, API handlers, and large administrative controllers. Architecture tests prevent new React-to-Prisma coupling and prevent the large-file baseline from increasing.

### Existing data foundation

The Prisma schema already contains strong foundations:

- Make, Model, ModelVariant, ModelSpec, engineering profiles, field-level engineering evidence, catalog evidence, and licensed/reviewed imagery.
- VIN-addressed Vehicle records containing decoded identity and configuration attributes.
- Ownership periods, installed parts, modifications, service records, awards, photos, owner-attributed private documents, listings, and marketplace activity.
- A 17-system parts taxonomy, component types, identifiers, applicability, compatibility, provider mappings, references, evidence, offers, and supplier refresh state.
- Source-backed maintenance rules scoped by make, model, variant, years, and powertrain, with confidence and review status.
- Market sources, sales, snapshots, and precomputed market summaries.
- Consumer commerce, Stripe webhook idempotency, fulfillment, community, and administration.

Important limitations:

- Generation is implicit in model/variant/year ranges rather than a first-class normalized entity.
- Factory equipment and regional configurations are not represented as a reusable configuration graph.
- Evidence models are domain-specific; there is no shared assertion/provenance contract across vehicle, service, mechanic, and parts intelligence.
- ServiceRecord is intentionally simple and does not identify procedures, findings, provider verification, parts consumed, source documents, or record visibility.
- Vehicle history is spread across several tables rather than projected from one lifecycle event contract.
- Enterprise organizations, durable API credentials, grants, audit events, quotas, and usage periods are not persisted.

### Existing intelligence capabilities

| Capability | Status | Current implementation | Principal gap |
| --- | --- | --- | --- |
| Public model identity | Implemented | Catalog projections, variants, specs, engineering profiles | Explicit generation and regional configuration |
| VIN decode | Partial | Authenticated, rate-limited NHTSA endpoint and VIN consensus helpers | Normalized resolution result, cache policy, unresolved attributes, provider adapter contract |
| Lifetime passport | Partial | Ownership, service, documents, photos, modifications, installed parts | Unified lifecycle events, verification/provenance, transfer policy per event |
| Maintenance intelligence | Partial/strong | Scoped rules, source/confidence/review, due calculations and UI | Configuration resolution, history-gap reasoning, evidence returned in a stable API contract |
| Mechanic intelligence | Early | Engineering profiles, constraint engine, dependencies, qualitative effects | Failure modes, inspection criteria, procedures, technician findings, service opportunity orchestration |
| Parts applicability | Partial/strong | Universal taxonomy, applicability rules, fitment confidence, exact identifier ranking | Durable interchange/supersession, configuration facts, enterprise response contract |
| Supplier discovery | Implemented foundation | Provider waterfall, eBay adapter, negative cache, locks, bounded refresh | Additional licensed supplier adapters and supplier-specific rights |
| Market intelligence | Implemented foundation | Precomputed summaries with freshness and cache isolation | Enterprise contract and evidence/source disclosure normalization |
| Manufacturer experience | Partial | Configured maker sites/subdomains and public catalog API | Full configurable ownership demo and tenant-aware white-label settings |
| Enterprise API | Early | Public manufacturer catalog, scopes, bearer parsing, constant-time verification, audit projection | Durable tenancy, keys, quotas, metering, authenticated endpoints, developer portal |
| Consumer workspace | Partial/strong | Shared model/VIN workspace and focused intelligence panels | All panels consuming stable shared application contracts |

## Target-state modular monolith

```text
Delivery
  consumer pages | maker sites | admin | /api/v1
        |
Application contracts
  vehicle resolution | lifecycle | service | mechanic | parts | fitment
        |
Domain policies
  identity | evidence | authorization | applicability | recommendation
        |
Infrastructure adapters
  Prisma repositories | NHTSA/OEM | suppliers | Stripe | storage | cache
```

Target domain ownership:

- `identity-access`: consumer sessions, administrators, enterprise principals, scopes, grants.
- `vehicle-catalog`: makes, models, generations, variants, configurations, specifications, evidence.
- `vehicle-resolution`: make/model and VIN resolution, ambiguity, unresolved attributes, provider adapters.
- `vehicle-lifecycle`: transferable events, ownership boundaries, provenance, authorized history projection.
- `service-intelligence`: factual service history, procedures performed, provider verification, bookings.
- `maintenance-intelligence`: applicable rules, due state, gaps, recommendations, priorities.
- `mechanic-intelligence`: systems, components, dependencies, failure modes, inspection criteria, findings.
- `parts-intelligence`: taxonomy, identifiers, applicability, interchange, supporting components, effects.
- `supplier-integrations`: catalogs, offers, availability, refresh locks, usage rights.
- `market-intelligence`: listings, sales, summaries, freshness, public evidence.
- `enterprise`: organizations, credentials, scopes, grants, audit, quotas, metering, API contracts.
- Existing commerce, fulfillment, community, manufacturer configuration, and administration remain bounded domains.

Dependencies point inward. Delivery code validates transport input and invokes an application use case. Domain code remains framework- and persistence-free. Infrastructure implements repositories and providers. Presentation creates explicit public, owner, enterprise, and administrator projections.

## Shared intelligence pipeline

Every consumer or enterprise intelligence operation should use this sequence:

1. Resolve input identity into a vehicle configuration candidate set.
2. Load only the normalized configuration fields required by the operation.
3. Establish viewer or enterprise authority before private history is read.
4. Load authorized history revision and applicable knowledge/evidence versions.
5. Evaluate deterministic rules and incompatibility constraints.
6. Return unresolved facts and abstain where evidence is insufficient.
7. Rank eligible actions or products.
8. Generate a structured response with confidence, evidence, and recommended next input.
9. Optionally produce a plain-language explanation from the structured result.

AI may explain, summarize, or help classify review candidates. It must not override compatibility, maintenance intervals, verified findings, authorization, or evidence requirements. No operation should send full histories or supplier catalogs to an AI provider.

## Core service contracts

### Vehicle resolution

```ts
type VehicleResolutionRequest =
  | { mode: "MODEL"; make: string; model: string; year?: number; variant?: string; region?: string }
  | { mode: "VIN"; vin: string; providerPreference?: string[] };

type VehicleResolution = {
  resolutionId: string;
  level: "MODEL" | "VIN" | "LIFETIME";
  status: "RESOLVED" | "AMBIGUOUS" | "INSUFFICIENT_DATA" | "UNSUPPORTED";
  configuration: VehicleConfiguration | null;
  candidates: VehicleConfigurationCandidate[];
  unresolvedAttributes: string[];
  confidence: Confidence;
  evidence: EvidenceReference[];
};
```

VIN decoding is one provider input to resolution, not proof of maintenance, installed equipment, or current configuration. Successful permitted decode results should be cached by normalized VIN plus provider/version. Owner history must not be included in a shared VIN cache.

### Lifecycle history

```ts
type VehicleLifecycleEvent = {
  id: string;
  vehicleId: string;
  type: "FACTORY" | "MILEAGE" | "SERVICE" | "REPAIR" | "INSPECTION" |
        "MODIFICATION" | "PART_INSTALL" | "OWNERSHIP" | "DOCUMENT";
  occurredAt: string;
  verification: "MANUFACTURER" | "SERVICE_PROVIDER" | "OWNER_REPORTED" | "IMPORTED" | "INFERRED";
  visibility: "PUBLIC" | "TRANSFERABLE" | "OWNER_PRIVATE" | "ADMIN_ONLY";
  source: EvidenceReference | null;
  payload: Record<string, unknown>;
};
```

Existing records should initially be adapted into this projection. Do not migrate all historical rows into a new table until the projection and transfer rules are proven. A later additive event table may store new cross-domain events while source-domain records remain authoritative.

### Service and mechanic intelligence

```ts
type ServiceIntelligenceRequest = {
  resolutionId: string;
  mileage?: number;
  operatingContext?: string[];
  authorizedHistoryRevision?: string;
  findings?: TechnicianFinding[];
};

type ServiceRecommendation = {
  code: string;
  kind: "REQUIRED_MAINTENANCE" | "UPCOMING" | "HISTORY_GAP" |
        "SUGGESTED_INSPECTION" | "CONFIRMED_FINDING";
  priority: "LOW" | "MEDIUM" | "HIGH" | "IMMEDIATE";
  status: "RECOMMENDED" | "NOT_APPLICABLE" | "NEEDS_INFORMATION";
  reason: string;
  due: { mileage?: number; date?: string } | null;
  procedures: string[];
  componentIds: string[];
  evidence: EvidenceReference[];
  confidence: Confidence;
  unresolvedAttributes: string[];
};
```

Predicted failures must never be labeled as diagnoses. Technician findings are separate inputs with their own verification. Required maintenance, suggested inspection, owner symptom, and confirmed finding remain distinct response kinds.

### Parts and fitment intelligence

```ts
type FitmentEvaluation = {
  status: "VERIFIED_COMPATIBLE" | "CONDITIONALLY_COMPATIBLE" |
          "INCOMPATIBLE" | "INSUFFICIENT_INFORMATION";
  reasons: string[];
  requiredAttributes: string[];
  supportingComponents: ComponentRequirement[];
  identifiers: PartIdentifierView[];
  alternatives: PartAlternativeView[];
  evidence: EvidenceReference[];
  confidence: Confidence;
};
```

Product titles and generated prose are weak discovery evidence only. Exact OEM/MPN identity, catalog fitment, configuration facts, approved interchange, or equivalent authoritative evidence must control verified compatibility.

## Data and evidence strategy

### Reference versus commercial data

| Class | Examples | Mutation pattern | Cache policy |
| --- | --- | --- | --- |
| Permanent reference | taxonomy, model identity, specifications, procedures | reviewed imports/admin changes | day-scale cache plus targeted invalidation |
| Versioned evidence | sources, applicability assertions, maintenance rules | append/review/supersede | cache by evidence version |
| Private lifecycle | mileage, service, findings, documents, installed parts | owner/provider commands | private, revision-keyed, never shared |
| Commercial | price, inventory, offers, market value | frequent provider refresh | independent short TTL and negative cache |

### Canonical evidence envelope

Future technical assertions should share these semantics even when stored in domain-specific tables:

- source identity and source type;
- source URL or document reference;
- usage/license classification;
- applicable make/model/generation/variant/year/region/configuration;
- assertion type and normalized value;
- verification/review status;
- confidence methodology;
- observed, verified, and expiration timestamps;
- superseded-by relationship where applicable.

Do not force all evidence into one polymorphic table immediately. First create a shared domain value object and projection; add normalized storage only when multiple domains require the same lifecycle and query pattern.

### Safe additive schema sequence

1. Add first-class `VehicleGeneration` and configuration dimensions only after catalog coverage and migration mapping are measured.
2. Add mechanic knowledge tables for System, ComponentKnowledge, FailureMode, InspectionCriterion, and ServiceProcedure with evidence links.
3. Add service verification/procedure/finding relations without removing existing ServiceRecord fields.
4. Add enterprise Organization, Membership, ApiCredential, VehicleGrant, AuditEvent, UsageBucket, and PlanEntitlement tables.
5. Add lifecycle event storage only after adapters can reproduce current passport output and privacy tests pass.

Every migration must be additive, tested on an isolated Neon branch using a direct connection, followed by Prisma validation, synthetic-data migration tests, privacy regression tests, query-plan review, and a rollback/forward-fix plan. Application traffic continues to use the pooled connection. No production customer data is copied into browser tests.

## Enterprise API design

The existing public manufacturer catalog remains compatible. New contracts should live under `/api/v1` and call shared application services:

| Endpoint | Authority | Initial response |
| --- | --- | --- |
| `POST /api/v1/vehicles/resolve` | `vehicle:resolve` | model/VIN resolution with ambiguity |
| `POST /api/v1/vin/decode` | `vin:decode` | normalized provider result, not private history |
| `POST /api/v1/intelligence/service` | `maintenance:read` | structured maintenance and history gaps |
| `POST /api/v1/intelligence/mechanic` | `mechanic:read` | systems, findings, inspections, opportunities |
| `POST /api/v1/intelligence/parts` | `parts:read` | applicable components and ranked products |
| `POST /api/v1/fitment/evaluate` | `fitment:evaluate` | four-state fitment decision |
| `POST /api/v1/parts/interchange` | `parts:read` | verified supersessions and alternatives |
| `GET /api/v1/vehicles/{id}/history` | `vehicle:read` plus grant | authorized lifecycle projection |
| `POST /api/v1/vehicles/{id}/events` | `vehicle:event:write` plus grant | idempotent authorized event command |

Requirements before the first authenticated endpoint:

- Durable organizations and hashed API credentials with create, reveal-once, rotate, revoke, expire, test/live separation, and last-used metadata.
- Tenant-scoped repository predicates and explicit manufacturer restrictions.
- Resource scopes plus a separate vehicle grant; `vehicle:read` never implies owner identity.
- Stable request IDs, structured error envelope, idempotency keys for mutations, bounded pagination, version headers, and deprecation policy.
- Audit events that exclude secrets and private payloads.
- Per-organization and per-operation quotas enforced before expensive provider or intelligence work.
- Data-rights policy attached to response fields and supplier/manufacturer sources.

## Developer trial and monetization

The developer experience should be delivered in phases:

1. Public documentation and static sample responses.
2. Organization signup using the existing identity system, with a sandbox key and fixed synthetic/permitted vehicles.
3. Request explorer showing structured results, evidence, latency, and remaining quota.
4. Usage dashboard based on aggregated operation buckets.
5. Paid tier only after operation cost and benchmark quality are measured.

Usage should be counted in memory per invocation where safe and flushed into hourly organization/operation buckets, with a durable idempotent reconciliation record for billable events. Do not insert one Neon row for every cheap request. High-cost supplier or AI operations may receive individual audit records because they affect quotas and reconciliation.

Reuse Stripe, but isolate enterprise subscriptions and invoices from consumer deposits, marketplace orders, and fulfillment. Final prices, allowances, and margins remain configuration—not hard-coded domain rules—until pilots establish cost and willingness to pay.

## Caching and cost-control policy

| Domain | Key | Policy | Invalidation |
| --- | --- | --- | --- |
| Catalog/configuration | make/model/generation/region/version | long public cache | reviewed catalog change |
| VIN provider result | VIN/provider/version | bounded private-safe cache | provider/version correction |
| Public maintenance knowledge | configuration/rule version | long public cache | rule review/publish |
| Private recommendations | vehicle/history revision/knowledge version | private short cache or request memo | mileage, service, part, finding, ownership change |
| Parts taxonomy | taxonomy version | long public cache | admin taxonomy mutation |
| Supplier offers | provider/query/context | provider TTL plus negative cache/lock | targeted refresh |
| Market summary | model/summary version | 24-hour public cache | summary refresh |
| Enterprise quota | tenant/period/operation | short bounded counter cache plus durable buckets | period/reconciliation |

Continue existing constraints: narrow selects, bounded pages, no N+1 relations, request deduplication, no supplier work on public GET, no client polling, and targeted tags. Measure Neon rows/calls/transfer and Vercel invocations/duration together. Add AI only after deterministic output exists, and record model/provider/token cost per intelligence operation without logging private prompts.

## Security and authorization invariants

- Preserve NextAuth credential/Google login, session renewal, production cookie domain, and manufacturer-subdomain sessions.
- Public clubs and invite-only meet pages remain public; participation and exact-location policies remain separate.
- Public caches contain no owner identity, private service cost, documents, findings, or enterprise-specific grants.
- Vehicle history requires both enterprise scope and a current explicit vehicle grant.
- Ownership transfer does not transfer prior-owner documents, contact information, notes, or private findings.
- Supplier credentials, API secrets, Stripe secrets, and source-restricted fields never enter client bundles or audit payloads.
- Every tenant-scoped repository method takes tenant identity explicitly; absence of a tenant predicate is a test failure.
- Administrative authority is checked against current database state for privileged operations.

## Commercial validation benchmark

Create a versioned synthetic/permitted fixture pack with at least:

- exact and ambiguous make/model resolution;
- valid, partial, unsupported, and conflicting VIN responses;
- scheduled, upcoming, overdue, and unknown maintenance;
- incomplete history and mileage uncertainty;
- stock and modified configurations;
- verified, conditional, incompatible, and insufficient-information fitment;
- exact OEM and MPN matches, supersession, aftermarket alternatives, and unrelated products;
- required supporting components and relevant service opportunities;
- explicit abstentions and deliberately misleading titles.

Each run records expected versus actual decision, false-positive rate, abstention correctness, unsupported numerical claims, evidence coverage, top-k parts relevance, p50/p95 latency, Prisma query count, rows transferred, supplier calls, cache hits, AI calls/tokens/cost, and operation cost estimate. Failures and unknowns remain visible. Pilot revenue or return-reduction claims cannot be published until a buyer-controlled comparison supports them.

## Ordered implementation roadmap

### Phase 0 — Contracts and benchmark harness

Dependencies: none.

Acceptance criteria:

- Versioned fixture schema and permitted test dataset exist.
- Vehicle resolution, evidence, service recommendation, and fitment contracts compile independently of Next.js/Prisma.
- Benchmark emits accuracy, abstention, latency, query, supplier, and AI-cost metrics.
- Existing consumer behavior and all regression suites remain green.

### Phase 1 — Unified vehicle resolution

Dependencies: Phase 0.

Acceptance criteria:

- Make/model and VIN inputs return one resolution contract.
- Provider adapters expose source/version and unresolved attributes.
- VIN results do not imply optional equipment, history, or installed components.
- Repeated permitted decode requests are cached and rate limited without cross-user private data.

### Phase 2 — Lifecycle and provenance projection

Dependencies: Phase 1.

Acceptance criteria:

- Existing factory, ownership, mileage, service, modification, installed-part, and document records project into a stable timeline.
- Every event has verification and visibility.
- Transfer tests prove prior-owner private data remains inaccessible.
- Existing VIN passport output is preserved.

### Phase 3 — Mechanic and service knowledge

Dependencies: Phases 0-2; licensed sources for published rules.

Acceptance criteria:

- System/component knowledge supports dependencies, failure modes, inspection criteria, and procedures with evidence.
- Recommendations distinguish required maintenance, suggested inspection, symptom, and confirmed finding.
- Unknown configuration causes abstention or a request for information.
- No predicted failure is presented as diagnosed.

### Phase 4 — Parts, interchange, and opportunity orchestration

Dependencies: Phases 1 and 3.

Acceptance criteria:

- Four-state fitment decisions use configuration and evidence.
- Supersession/interchange requires verified relationships.
- Supporting parts and service opportunities are explainable and non-duplicative.
- Existing eBay attribution, direct-supplier precedence, caches, and affiliate behavior remain intact.

### Phase 5 — Enterprise control plane and first APIs

Dependencies: stable Phase 0 contracts; Phase 1 for first endpoint.

Acceptance criteria:

- Durable organizations, hashed keys, rotation/revocation, scopes, grants, audit, and quotas exist.
- Tenant-isolation and authorization regression suites fail closed.
- Resolve and fitment endpoints publish OpenAPI examples and structured errors.
- Usage is aggregated without a row per cheap request.

### Phase 6 — Developer trial and Ferrari pilot

Dependencies: Phase 5 and benchmark thresholds agreed with product leadership.

Acceptance criteria:

- Sandbox signup/key flow uses permitted fixtures and strict quotas.
- Ferrari demo is configuration-driven and clearly labeled independent unless authorized otherwise.
- Trial users can inspect evidence, latency, quota, and documentation.
- Pilot success criteria are measured rather than claimed.

### Phase 7 — Paid usage and broader white label

Dependencies: validated cost, quality, rights, and pilot demand.

Acceptance criteria:

- Enterprise billing is isolated from consumer Stripe workflows.
- Reconciliation, entitlements, overage behavior, and support procedures are tested.
- Adding a manufacturer requires configuration and authorized mappings, not copied application code.

## Regression requirements for every phase

- Unit tests for domain decisions, ambiguity, abstention, evidence, and authorization.
- Repository tests for selective queries, tenant predicates, pagination, and transaction boundaries.
- Contract tests for API versioning, errors, idempotency, and additive compatibility.
- Browser tests for Google/credentials login persistence, subdomains, account isolation, owner passport, parts, clubs/meets, admin, Stripe-safe test flows, and affiliate links.
- Privacy tests proving public/shared caches exclude private and cross-tenant data.
- Production build, TypeScript, critical lint, migration replay, and query-usage guardrails.
- Synthetic or isolated databases only; no production customer data.

## Risks, blockers, and licensing dependencies

| Risk | Required resolution |
| --- | --- |
| OEM configuration, service procedure, labor, and part-number rights | Written source-by-source usage terms before commercial exposure |
| VIN coverage varies by market/provider | Adapter provenance, confidence, and explicit unresolved attributes |
| Incomplete owner history creates false overdue conclusions | Gap status and abstention; never treat missing records as proof work was not done |
| Product-title fitment false positives | Authoritative identifiers/configuration evidence and conservative decision states |
| Interchange claims create safety/liability exposure | Verified source, review workflow, applicable configuration, effective dates |
| Manufacturer branding or partnership implication | Authorized assets and explicit independent-demo labeling |
| AI hallucination and private-data leakage | Deterministic facts first, compact retrieval, no shared personalized cache, structured-output validation |
| Per-request metering cost exceeds API margin | Aggregated counters, sampled diagnostics, operation-level cost benchmark |
| Schema expansion creates migration risk | Additive branch-tested migrations and dual-read/projection transitions |
| Current modularization remains incomplete | Continue bounded extractions only when required by the next use case |

## Definition of platform readiness

SupercarDash is ready for a commercial intelligence pilot when a buyer can submit a permitted vehicle input, receive a structured and explainable result from shared consumer/enterprise services, observe correct abstention, remain isolated from every other tenant and owner, measure operation cost and latency, and reproduce benchmark results without production customer data. A polished demo without those properties is not enterprise readiness.
