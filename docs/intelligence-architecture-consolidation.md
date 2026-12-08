# Automotive intelligence consolidation

Development audit, December 5, 2026. The checkout contains both the development branch and substantial earlier uncommitted work. The ownership and execution audit below describes that checkout. This commit contains the consolidation changes in the removal ledger, the economic metric, the recall checkpoint correction, regression coverage, and the inventory generator. Earlier cognitive planner, learning, graph, and local-model experiments have a separate integration history. A deployment from this commit alone would not contain all the capabilities described here.

## Architecture and runtime

Before this batch

```mermaid
flowchart LR
  A[Four v1 endpoints] --> B[Four copies of vehicle admission]
  B --> V[Vehicle resolver]
  UI[Owner UI] --> W[Window selection in UI]
  W --> S[Server admission and window selection]
  S --> P[Groq transport]
  R[Parts inquiry runner] --> P
  P --> L[Reserved execution]
  P --> U[Optional unreserved two-call fallback]
  D[Workshop interpreters] --> C[Repeated physical conversions]
```

After this batch

```mermaid
flowchart LR
  A[Resolve, batch, fitment, evaluate] --> V[Shared vehicle contract and resolver]
  H[Owner and manufacturer UI] --> I[Scoped investigation and shared observation window]
  I --> T[Deterministic triage and safety]
  T --> O[Eligible owner reasoning]
  B[Authenticated shop pilot] --> O
  O --> K[Permitted evidence and validated tools]
  K --> E[Metered execution]
  P[Parts inquiry] --> E
  E --> G[Single Groq transport]
  G --> L[Provider settlement]
  B --> F[Vehicle and product policy]
  F --> M[Fitment, service and commercial metering]
  D[Workshop interpreters] --> C[Typed workshop units]
```

The B2B cognitive connection in this diagram is the local test-key pilot. Manufacturer UI uses a locked make and currently disables hosted owner reasoning. Exact product lookups, safety decisions, and commercial authorization have their own entry conditions.

| Surface | Runtime path and boundary |
|---|---|
| B2C | MechanicPageContent → MechanicConversation → investigation replay and code/manual lookup. An eligible signed-in owner can call /api/mechanic/reason. The server checks identity, organization, safety, capability and idempotency before runConsumerMechanicReasoning. Private garage context is owner-scoped. |
| Manufacturer | app/maker-sites/[makeSlug]/mechanic → shared page with locked make. The shared page enables hosted reasoning only when no make is locked. Manufacturer-specific foundation coverage and hosted inference are separate release decisions. |
| Shop | /api/v1/intelligence/evaluate → commercial authentication, environment, product scope, fixture and make checks → vehicle resolution → deterministic inquiry review → enrolled local shop reasoning on an eligible abstention. Live mechanic decisions still have a benchmark gate. |
| Parts and developer demo | Developer/account routes use session or sandbox credentials. Commercial parts inquiries accept their own stricter vehicle shape. parts-enquiries and recovery-agent-runs select deterministic or metered extraction, followed by authorized application, inventory and pricing records. Published fitment lookup has more restrictive source/configuration requirements than preliminary catalog lookup. |
| Operations | Admin evaluation and knowledge studio require their own admission. Mechanic model lab, transfer scripts and source importers are offline. Vercel cron entries cover meet lifecycle, usage alerts and user part orders. None establishes a mechanic model training process. |

Generate the static index from the checkout with `node scripts/audit-intelligence-architecture.mjs > /tmp/supercardash-architecture.json`. It reports path, category, proposed disposition, direct importers/dependencies, referenced packages, possible Prisma models, security signals, and reachable API routes/tests. In the audited checkout it indexed 2,090 inputs and found 71 byte-identical shadow copies (59 JavaScript or TypeScript files) and 58 files without an observed static consumer. The index includes source, migrations, fixtures, config and jobs. Type imports, dynamic dispatch, Next conventions, CLI discovery, HTTP clients and string-based table references limit static attribution. A zero caller count is a review candidate. No shadow file was deleted. Security decisions and behavioral overlaps require the runtime map and matrix below.

## Ownership inside the modular monolith

Paths without a prefix in a module cell are relative to that module. “Local” identifies a capability audited in earlier working-tree changes. Runtime availability also depends on authorization and feature configuration.

| # | Capability | Owner and responsibility |
|---|---|---|
| 1 | Vehicle identity/configuration | modules/vehicle-resolution, application/resolve-vehicle and domain/request-schema. Catalog candidate, vPIC decode, ambiguity, evidence and factory qualifiers. Consumers retain route-specific scope. |
| 2 | Automotive taxonomy | lib/parts/catalog-taxonomy owns catalog names; mechanic-intelligence/domain/vehicle-system-knowledge owns diagnostic systems. Keep provider category IDs as external mappings. A complete versioned crosswalk between the two vocabularies is outstanding. |
| 3 | Engineering knowledge | modules/mechanic-intelligence, infrastructure/mechanic-knowledge-read plus local knowledge/workflow. Source editions, approved uses, reviewed rules, and applicability stay attached to evidence. |
| 4 | Causal relationships | mechanic-intelligence/domain/vehicle-system-relationships plus local infrastructure/knowledge/retrieval for published typed edges. Source revisions and negative evidence govern applicability. |
| 5 | Diagnostic codes | mechanic-intelligence/domain/diagnostic-code-reference and lib/mechanic-assistant/code-catalog-client. Require an exact code and compatible namespace to identify a definition. A code alone cannot authorize a repair. |
| 6 | Structured observations | mechanic-intelligence/domain/investigation-state and local engineering-perception. Preserve turn, value, units and testing condition; distinguish command, sensor reading and physical response. |
| 7 | Engineering calculations | mechanic-intelligence/domain/workshop-units for shared browser-safe physical conversions; local engineering-tools for server-selected formulas and allowlisted dimensions. Keep display precision and applicability with each interpreter. |
| 8 | Hypotheses | intelligence-orchestration/application/reason-about-vehicle and rank-vehicle-investigation. Local cognitive plan selects evidence and tests. Validate decisions against supplied observations and admitted tools. |
| 9 | Maintenance | lib/maintenance/applicability, recommendations and modules/maintenance/domain/maintenance-health. Vehicle configuration and relevant lifecycle record determine rule eligibility. |
| 10 | Service operations | mechanic-intelligence/domain/repair-operations and intelligence-orchestration/application/evaluate-repair-parts. A verified finding and capability grant precede repair-linked parts. Service history has its own write repository. |
| 11 | Fitment/interchange | modules/parts-intelligence/domain/fitment, demand-recovery/domain/parts-fitment and lib/enterprise/intelligence-repositories. Preserve product-specific qualifiers and explicit authorized evidence. Broad, authoritative supersession coverage remains outstanding. |
| 12 | Retrieval | mechanic-intelligence/infrastructure/knowledge/retrieval (local) reads authorized published edges in PostgreSQL. Versioned manual retrieval supports the existing fallback. Exact identifiers stay with their owning resolver. Semantic retrieval remains offline. |
| 13 | Investigation and vehicle memory | mechanic-intelligence/domain/investigation-state and inquiry-window, lib/mechanic-assistant/investigation-checkpoint, vehicle-workspace/infrastructure/diagnostic-vehicle-memory. Partition before selecting turns; returning to a prior topic restores its own state. |
| 14 | Procedural skills | mechanic-intelligence/domain/diagnostic-skill (local). Reuse an applicable released pathway with verified observations and safety gates. |
| 15 | Episodic experience | mechanic-intelligence/infrastructure/knowledge/diagnostic-experience (local). Consent, deduplication, tenant scope, expiry, revocation and verified outcome are prerequisites. |
| 16 | Adaptive routing | mechanic-intelligence/application/adaptive-investigation (local) selects eligible skill reuse, composition or metered reasoning. Its admin pilot and ordinary customer pathways have different eligibility. |
| 17 | Provider execution | lib/enterprise/recovery-agent-provider owns transport, structured output, timeout, usage and headers. recovery-agent-runs owns admission, execution lifecycle and result replay. |
| 18 | Authorization | modules/enterprise owns principal and scope. intelligence-orchestration/domain/agent-capability-policy narrows actions. Session ownership, make restrictions, sandbox fixtures and admin checks remain at their boundaries. |
| 19 | Safety and evidence | mechanic-intelligence/domain/symptom-triage, engineering-approval and scoped repository reads. Immediate safety disposition precedes inference and parts suggestions. |
| 20 | Provider accounting | lib/enterprise/recovery-provider-ledger and demand-recovery/domain/recovery-ai-quota reserve and reconcile actual provider tokens. Admin runs still consume shared capacity. |
| 21 | Commercial metering | modules/enterprise-billing/domain/parts-shadow-billing and lib/enterprise/parts-shadow-settlement. Customer intelligence units, settlement and reconciliation have a different ledger from provider tokens. |
| 22 | Evaluation | modules/benchmarking/domain/mechanic-comparison-matrix, mechanic-training-comparison and scripts/mechanic-model-lab. Frozen dataset/context, observed answer coverage, safety and estimated cost per exact case drive comparison. |

## Dependencies and cost decisions

| Tool | Decision and license considerations |
|---|---|
| Groq / Vercel AI SDK | Keep the existing direct Groq adapter. SDK and Groq adapter are Apache-2.0 candidates. An SDK would still need the existing atomic reservation, idempotency, retry and commercial controls. No demonstrated request reduction or unmet streaming requirement. Hosted Groq has separate account terms and limits. |
| Math.js | Existing local server pilot uses pinned 15.3.0, Apache-2.0. Keep it behind an allowlisted interface. Shared browser-side length and temperature conversions use plain TypeScript. This batch adds no package. |
| pgvector / Transformers.js / BGE | pgvector uses the PostgreSQL License, Transformers.js Apache-2.0, upstream BGE-small-en-v1.5 model card MIT. Prior local lab compared full text, vectors and reciprocal rank fusion. Four queries over eight passages gave top-one counts of 1, 3 and 3. Lab load ~1.16 s, warm query 3–4 ms, RSS increase ~408 MiB. Keep embeddings offline pending identifier and vehicle-scope evaluation. Derived embeddings would need source, edition, content hash, model, permissions and rebuild/invalidation metadata. |
| Graphology / LangGraph.js | MIT. Indexed scoped SQL already handles bounded adjacency. Investigation replay and the transaction ledger already provide state and retries. Defer both until a measured gap justifies a second graph or orchestration interface. |
| Docling | MIT code; OCR/layout weights and source documents have separate rights. Offline candidate after measuring table, unit, page, negation and formula fidelity on an authorized edition. No customer-request document processing. |
| Promptfoo / DSPy | Offline candidates. Use existing sealed and matrix runners first. Check the exact license of the distribution and any enterprise features before adoption. DSPy uses MIT and requires a disjoint tuning set and reliable objective. [DSPy repository](https://github.com/stanfordnlp/dspy) · [Promptfoo repository](https://github.com/promptfoo/promptfoo) |
| scikit-learn / pgmpy / PyTorch, PyG, PEFT, ONNX | Training and calibration deferred. Version-specific package, weight, dataset and export rights require individual review. A generated conclusion or purchase is insufficient evidence for a repair outcome. |

Runtime facts, model weights, third-party documents and permission to send a source to a model are distinct grants. Existing sources must be evaluated by revision, channel, tenant, configuration and intended use. Public availability alone cannot establish those grants.

## Consolidation and rollback ledger

| Change | Consumers, verification and rollback |
|---|---|
| Four duplicate vehicle validators → one strict discriminated schema and inferred request type | V1 single resolution, batch resolution, intelligence and fitment. Trim, bounds, unknown fields and imperfect-VIN resolution semantics preserved. Regression and enterprise API tests. Revert all four call sites and contract together. |
| Optional two-call unreserved parts interpretation → single metered extraction | The old second call had no production caller. Missing reservation now fails before HTTP; 429 and unreported usage remain conservative. Existing parts run still validates and uses real catalog evidence. Provider, ledger and pilot tests. Roll back the commit as a unit if needed, retaining the requirement to reserve before dispatch in any forward fix. |
| Duplicated Groq default → configuredGroqModel | Transport and run entries share the same configured model. Provider tests check admission and reconciliation. Rollback has no data migration. |
| Duplicated selection of context → inquiryWindow | Client and server retain origin and latest two reports from the selected investigation. No session key or persisted payload format changed. Regression and browser topic-switch tests. |
| Repeated physical conversions → workshop-units | Ten workshop interpreters share inch/metric or Fahrenheit conversion. Existing tolerances, display precision and safety rules remain with callers. Unit and workshop suites cover rollback. |
| Session-dependent recall checkpoint → explicit UTC | PostgreSQL TIMESTAMP column previously stored noon UTC as 07:00 under the local database timezone. Isolated revision test reproduced it. The upsert now writes a UTC wall-clock value and retains ordering under concurrent refreshes. Existing records naturally refresh; no historical rewrite. |
| Estimated spend → total spend and estimated spend per exact benchmark case | Shared scorer counts every priced attempt in the numerator, including wrong results. An unpriced case or zero exact cases yields unknown. The denominator is the rubric's exact action/evidence outcome, which can include an appropriate abstention. Keep answer coverage visible separately. Additive output, no customer billing change. |

The asynchronous saved-model browser test now waits for the expected second viewer request. The ownership and request-count assertions still apply.

No external dependencies, production migrations, new polling, or new hosted services were required. Existing shadow copies and domain-specific evidence policies remain review items. A selected investigation window does not provide cross-device persistence by itself.

## Production evidence and economics

Read-only inspection of the existing production run ledger, limited to the latest 200 entries, returned 20 records. No prompts, VINs, customer identities or provider secrets were collected. The local checkout had no configured Groq credential or owner/shop enrollment for a hosted diagnostic call.

| Production outcome | Rows | Recorded calls | Input / output tokens | Mean recorded duration |
|---|---:|---:|---:|---:|
| Completed, GROQ, legacy recovery/parts | 7 | 11 | 5,126 / 1,335 | 686 ms |
| Failed, GROQ | 5 | 2 | 0 / 0 recorded | 194 ms |
| Completed, deterministic | 8 | 0 | 0 / 0 | 0 ms recorded |

All seven completed Groq rows lacked pricing. Two provider requests on failed rows had no recorded token consumption in the aggregate. Zero durations on deterministic rows reflect instrumentation. There were no owner/shop cognitive-prefix runs in this sample. The run ledger and shadow settlement table exist in production. The local MechanicAssertion table was absent there. Production evidence therefore establishes historic parts execution only. Use per-attempt actual cost, retry costs, retrieval and licensing cost plus allocated infrastructure/review to compute fully loaded cost per independently correct resolution. It is unknown today. Never equate a successful HTTP request with a solved task.

## Intelligence evidence and release gates

Matched development comparison on the same local model and four audience/task pairs. Motor electrical power was asked once per audience, temperature equivalence once for the owner, and volume flow once for the shop. Those are **three distinct questions**. Reference values are 24 W, zero temperature change and 4 L/min. No sealed grading key was used. [Per-inquiry replies, usage, and routing decisions](./intelligence-consolidation-measurements.json)

| Arm | Correct / answered / attempted | Calls | Reported input / output text tokens | Mean observed time |
|---|---|---:|---:|---:|
| A. Offline deterministic owner/shop replay | 0 / 0 / 4 | 0 | 0 / 0 | 37 ms combined probe per input |
| B. Unaided Apple on-device model | 2 / 4 / 4 | 4 | 271 / 72 | 469 ms generation |
| C. Same model with engineering tools | 4 / 4 / 4 | 4 | 1,137 / 300 | 1,431 ms generation |
| D. Same planner with top fused lexical/vector passage from eight attributed passages | 4 / 4 / 4 | 4 | 1,380 / 299 | 1,507 ms generation |
| E. Same planner with scoped published-graph lookup | 4 / 4 / 4; no applicable graph passage or released skill on these inputs | 4 | 1,137 / 296 | 1,453 ms generation |
| F. Adaptive routing on the same four inquiries | 4/4 selected bounded provider reasoning. Zero eligible skill reuses or experience reads. | Routed only | No second call | Field outcome score outstanding |

B returned 48.67 °C for equivalent temperatures and 6.67 L/min for 2 L in 30 seconds. C supplied the correct results. On these cases tools bought two additional correct answers, with more tokens and longer generation. D added 243 input tokens over C with identical correctness. Topical passages such as resistance-test precautions did not establish the electrical power answer. E had zero authorized applicable passages in the local database for those inputs. The adaptive router had no verified variant binding or candidate skills and selected bounded provider reasoning on all four. These checks exercise fallback; benefits from related graph evidence and field-verified reuse still need matched cases that actually activate them. Text token counts exclude schema and are not Groq-billed usage. Generator and replay clocks cover different work. This is a developer regression, with the questions known during development.

Separately, the local owner and shop metered services used real Apple inference over intercepted Groq HTTP against disposable PostgreSQL. Both returned 24 W for the 8,000 mV / 3 A inquiry. Each used one recorded call with idempotent replay. Scoped published fixtures reached the planner, and revoked evidence was excluded. Browser coverage exercises real application routes with provider access disabled. Hosted diagnostic execution through both authenticated surfaces, production graph retrieval, and field resolution cost remain unverified.

Local regression verification for the working tree passed 1,233 unit tests, 13 provider tests, six PostgreSQL integration tests, 191 Chromium tests, TypeScript checking, and a local production build. The standalone consolidation snapshot also passed its 966 unit tests, 13 provider tests, production build and 142 Chromium tests. The larger checkout includes earlier uncommitted features and tests.

The recorded owner blind Form 2 deterministic result was **0/8 for the owner and 0/8 for the partner**, against a required 8/8 on each. Preserve those failures as regressions. Freeze fresh questions, marks and thresholds before either agent reads them. Keep original answers, missing answers, unsafe suggestions, evidence, calls and cost for every attempt. Score normal retrieval versus the correct permitted passage supplied to separate retrieval gaps from reasoning gaps. Keep test-author and grader independent of the answering process. Deterministic source-derived keys can grade exact tasks without an external mechanic. Mark ambiguous judgment tasks unverified until there is a defensible reference. Full A1–A8 performance is unresolved.

## Compatibility, acquisition and promotion

Apply any future graph tables additively in an isolated PostgreSQL branch. Validate old and new reads against the same rights and applicability, then enable one tenant/channel behind the existing gate. Preserve ordinary v1 status, request shape, idempotency and manufacturer isolation. A rollback disables the new reader before reverting its adapter. Keep prior published revisions, ledger rows and customer records. Rebuild derived indexes by edition and model; recheck authorization and revocation on reads. Legacy manual and reviewed-rule paths have different evidence and commercial grants and cannot blindly share cached responses.

For a human-free intake, first automate one structured, rights-cleared assertion class with a reproducible verifier. Bind source edition, locator, units, scope, grants, validation policy and transaction identity. Require independent recomputation, conflict/negative checks, explicit vehicle applicability and separate fixtures for stale, revoked and cross-tenant data. Ambiguous prose, OEM procedures and inferred outcomes remain held. Current reviewBatch and reviewEpisode still require designated reviewers. A model acting as its own reviewer must not be relabeled independent verification.

## Competitive readiness

**Track A — overlapping commercial tasks.** Use the same authorized input, catalog edition, vehicle configuration and response budget for variant resolution, exact part identification, fitment and missing-operation justification. Grade exact top-one matches, wrong confident matches, abstention, required-operation precision/recall and evidence. Pair normal-access and equal-evidence runs. Retain unknown costs for either party.

**Track B — SupercarDash differentiation.** Use sealed unseen diagnostic conversations with and without codes, measurement interpretation, topic switches, safety escalation, transfer to unfamiliar vehicles and field-verified pathway reuse. Grade correctness, coverage, unsafe advice, unsupported parts, latency, calls, usage and cost per correct resolved task.

Partly reports 95.2% exact variant resolution across 250 vehicles, 75% top-one part identification on 257 OEM parts, and a 37% match between suggested operations and shop-added operations on 100 US repair jobs. These are publisher-reported figures. We had no authorized matched Partly run, shared customer catalog or internal cost data. The four measurement inquiries above cannot establish parity on those tasks. [Partly Interpreter 3](https://www.partly.com/us/interpreter-3) · [Published benchmark methodology](https://www.partly.com/us/articles/press-releases/interpreter-3-outperforms-general-ai-models-on-automotive-repair)

Release remains on hold. Open gates include a fresh blind A1–A8 pass from both actual agents, a hosted authenticated diagnostic trace from both audiences in an authorized test environment, verified source coverage including OEM variants and interchange, measured D/E/F improvements, validated machine-only acceptance, and priced outcomes. No Partly parity, production cognitive traffic or ASE credential is established.
