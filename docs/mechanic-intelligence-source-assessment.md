# Mechanic Intelligence Data-Source Assessment and Implementation Plan

## Decision

SupercarDash can begin a bounded knowledge-foundation pilot with NHTSA data and reviewed BSD-licensed engineering concepts. It must not import ACES/PIES reference databases, MOTOR data, manufacturer procedures, supplier fitment feeds, or other contract-controlled material until the applicable license explicitly permits SupercarDash's storage, transformation, display, API, white-label, and model-training uses.

OBDb is conditionally usable, not an unrestricted public-data source. Its vehicle signal definitions are generally CC BY-SA 4.0, require attribution, and carry share-alike obligations for adapted signal-definition data. OBDb also asks commercial product teams to contact its maintainers before launch. Keep it in an isolated, attributed dataset and do not blend it irreversibly into proprietary records.

This phase is an assessment and schema plan only. It authorizes no importer, production migration, bulk download, or accuracy claim. Legal review and independently verified benchmarks remain release gates.

## Existing foundation audit

The current platform has useful identity, fitment, maintenance, and evidence primitives, but it does not yet contain the mechanical relationships required for a defensible diagnostic or service-recommendation engine.

| Capability | Current foundation | Coverage | Missing foundation |
| --- | --- | --- | --- |
| Vehicle identity and configuration | `Make`, `Model`, `ModelVariant`, `ModelEngineeringProfile`, `ModelCatalogEvidence` | Partial | Authoritative configuration assertions, equipment dependencies, market applicability, conflict resolution |
| Engineering profile | `ModelEngineeringProfile`, `ModelEngineeringEvidence` | Partial | Units, assertion-level provenance, validity dates, supersession, rights and review state |
| System taxonomy | `PartCategory`, 17-system catalog taxonomy | Good classification | Explicit system/subsystem hierarchy and non-parts mechanical concepts |
| Component taxonomy | `PartComponentType`, aliases, `systemGroup`, fitment risk | Good parts foundation | Component functions, specifications, failure modes, locations and configuration-specific installation |
| Component dependencies | `PartTypeRelationship`, `PartEngineeringEffect.dependencies` | Partial | Direction, conditions, effect type, evidence, applicability and conflict state |
| Maintenance | `MaintenanceRule`, `MaintenanceRulePart` | Good interval foundation | Operating-condition modifiers, reset/inspection criteria, supersession and completed-history evaluation |
| Service history | `ServiceRecord` and service-intelligence projections | Good factual history | Normalized performed operations, measured findings, evidence linkage and procedure version |
| Failure modes and symptoms | Mechanic domain contracts only | Missing persistence | Canonical identities, symptom likelihood, causal prerequisites, exclusions and verification inspections |
| Inspection and procedure knowledge | Mechanic domain contracts only | Missing persistence | Ordered steps, prerequisites, safety class, tools, measurements, pass/fail criteria and source rights |
| Parts and fitment | `ModelPartApplicability`, `PartCompatibility`, provider mappings, catalog references | Strong but distributed | One resolved applicability assertion, service-operation requirements, quantities and supersessions |
| Evidence | Multiple domain-specific evidence models | Partial | Shared source registry, assertion-level citations, license rights, rejection/conflict and expiration |
| Recommendation safety | Pure mechanic contracts and policy | Initial foundation | Repository adapters, deterministic evaluation, benchmark fixtures and independent validation |

The existing mechanic safety rules remain authoritative: symptoms are not findings, possible causes require inspections, confirmed findings require provider evidence, missing history is not proof of missed service, and no mechanical-health score may be inferred from documentation completeness.

## Source registry assessment

`Commercial status` below is an engineering gate, not legal advice. A source marked `FREE WITH CONDITIONS` still requires the listed controls and a recorded license review.

| Source | Authoritative scope and reliability | License / commercial status | Approved initial use | Restrictions and required controls |
| --- | --- | --- | --- | --- |
| [NHTSA vPIC API](https://vpic.nhtsa.dot.gov/api/) | High for VIN decoding and manufacturer-submitted Part 565 identity fields; not a repair authority | `FREE WITH CONDITIONS`; NHTSA describes the service as public/free and publishes traffic guidance in its [vPIC FAQ](https://vpic.nhtsa.dot.gov/api/home/index/faq) | Resolve VIN identity and configuration candidates; preserve raw field names, decode date and API version | Cache by normalized VIN/input; use batch/off-peak access; record unresolved/ambiguous values; never treat decoded identity as proof of installed equipment or condition |
| [NHTSA recalls](https://www.nhtsa.gov/nhtsa-datasets-and-apis) | High for submitted safety recall campaigns and remedy status | `PUBLIC GOVERNMENT DATA`; verify endpoint terms and document rights before each importer | Campaign applicability, risk notices, remedy metadata and source links | Recall applicability is not proof that a specific VIN is affected or unrepaired unless VIN-level authoritative status confirms it; retain campaign revision dates |
| [NHTSA manufacturer communications](https://www.nhtsa.gov/nhtsa-datasets-and-apis) | High as evidence that a manufacturer communication exists; technical applicability varies by document | `PUBLIC ACCESS / DOCUMENT-SPECIFIC RIGHTS REVIEW` | Index metadata, identifiers, affected products, dates and source links; ingest normalized assertions only after review | Do not bulk duplicate PDFs; do not imply every communication is a recall or mandatory service; inspect document-specific copyright and supersession |
| [NHTSA complaints](https://www.nhtsa.gov/nhtsa-datasets-and-apis) | Useful owner-reported signal; unverified and subject to selection, duplicate and reporting bias | `PUBLIC GOVERNMENT DATA`; verify endpoint terms | Aggregate hypothesis discovery, benchmark candidate selection and safety escalation signals | Never use a complaint as a confirmed failure, diagnosis, prevalence estimate or service instruction; suppress small or identifying slices |
| [OBDb](https://github.com/obdb) | Community-maintained signal and DTC definitions confirmed to varying degrees on real vehicles | `FREE WITH CONDITIONS`; generally CC BY-SA 4.0, repository/file license must be checked | Isolated vehicle-signal definitions, attribution-visible diagnostics reference and test fixtures | Contact maintainers before product launch; retain source revision and attribution; share adapted signal definitions as required; do not assume all repositories/files have identical rights or verified coverage |
| [OBDex](https://github.com/foerbsnavi/OBDex) | Community code definitions and links to supporting documents | `CANDIDATE`; project data is labeled [CC0 1.0](https://github.com/foerbsnavi/OBDex/blob/main/LICENSE-DATA) | Screen a pinned sample for potential code definitions and links to primary sources | Spot-check each published definition and applicability. Review cited OEM documents separately. Exclude repair procedures, cause rankings, and cost estimates from the first import. |
| [Automotive Faults Dataset](https://zenodo.org/records/15626055) | Research collection of symptom, diagnosis, and resolution records and flowcharts | `CANDIDATE`; repository record lists CC BY 4.0 | Review case structure and use examples to identify missing test scenarios | Establish how cases were collected and how outcomes were confirmed. Record attribution and audit underlying rights before training or display. Keep examples without independent confirmation out of the held-out answer set. |
| [DieselOBD](https://github.com/AbouAbdallah-Lounis/OBD-Dataset) | OBD sensor measurements and reported codes from eight diesel vehicles | `CANDIDATE`; repository labels the dataset CC BY 4.0 | Offline tests for ingestion, units, reporting of multiple codes, and missing readings | Keep every sample from one vehicle together if splitting the dataset. A recorded code or absence of a code does not establish the root cause, a successful repair, or the overall condition of a vehicle. |
| [Project Chrono](https://github.com/projectchrono/chrono) | Strong general multibody and vehicle-dynamics modeling framework; not vehicle service data | `FREE WITH CONDITIONS`; [BSD 3-Clause](https://github.com/projectchrono/chrono/blob/main/LICENSE) | Reviewed engineering concepts, dependency vocabulary, offline benchmark models and dimensional test cases | Preserve notices and avoid endorsement; do not run full simulations on ordinary requests; do not convert simulation outputs into vehicle-specific facts without validation |
| [Modelica Standard Library](https://github.com/modelica/ModelicaStandardLibrary) | Strong general physical-system components, units and equations; not OEM service authority | `FREE WITH CONDITIONS`; [BSD 3-Clause](https://github.com/modelica/ModelicaStandardLibrary/blob/master/LICENSE) | Units, physical-domain vocabulary, reviewed relationships and offline deterministic test cases | Preserve notices and attribution; manually review derived rules; no assumption that generic equations establish a specific model threshold |
| [Modelica VehicleInterfaces](https://github.com/modelica/VehicleInterfaces) | Strong standard interfaces and subsystem architecture for vehicle models | `FREE WITH CONDITIONS`; BSD 3-Clause | System/subsystem naming inspiration, ports/dependencies and architecture validation | Treat as an interface framework, not fitment, procedure or maintenance data; preserve notices and avoid endorsement |
| [Auto Care ACES/PIES](https://www.autocare.org/data-standards/subscriptions) and reference databases | Industry-standard vehicle/parts communication and reference identifiers | `LICENSE REQUIRED`; subscriptions and data license agreement required | Design-compatible external identifiers and a future licensed adapter | No import until contract covers storage, derived mappings, consumer display, API/white-label redistribution, caching, retention and termination behavior; version every reference database |
| MOTOR maintenance and repair data | Commercial maintenance schedules, specifications, procedures and related vehicle data | `LICENSE REQUIRED`; MOTOR markets API/data licensing | Future licensed schedule, specification and procedure adapter | No scraping or copying; contract must define markets, users, display/API rights, cache duration, attribution, derived data and post-termination deletion; keep MOTOR content logically separable |
| Authorized manufacturer technical information | Highest authority for the covered model, market, configuration and publication version | `SOURCE/CONTRACT SPECIFIC` | Manufacturer adapter for approved schedules, procedures, specifications, campaigns and supersessions | Public visibility does not grant redistribution; record authorization, market, language, document revision, VIN/configuration scope, quotation rights and white-label/API permissions |
| Authorized supplier catalogs | High for the supplier's own part identity; fitment quality varies by catalog and configuration | `SOURCE/CONTRACT SPECIFIC` | Part identity, supersession, service-kit contents, applicability and offer links | Supplier claims do not override OEM configuration evidence; separate technical fitment from commercial ranking; record update and deletion obligations |

### OEM bulletin link index

The [Sprint 2 source table](mechanic-diagnostic-sprints.md) records publisher, revision, and vehicle scope for the references shown by the public Assistant, including its make-scoped public pages. NHTSA publishes communications supplied by manufacturers through its reporting program. The manufacturer remains the source of the applicability and procedure. [NHTSA manufacturer communications](https://www.nhtsa.gov/vehicle-manufacturers/manufacturer-communications)

| Reviewed edition | Public Assistant | Commercial display, API and white-label delivery | Document ingestion and AI training |
| --- | --- | --- | --- |
| [GM 22-NA-171, January 2023](https://static.nhtsa.gov/odi/tsbs/2023/MC-10231421-0001.pdf) | Direct link and original scope summary, including the GM Korea market distinction | No permission identified for these uses | No permission identified for these uses |
| [Nissan NTB19-030, April 2019](https://static.nhtsa.gov/odi/tsbs/2019/MC-10160183-9999.pdf) | Direct link and original scope summary for the indexed U.S. vehicles | No permission identified for these uses | No permission identified for these uses |
| [Subaru 09-115-24R, April 2025 revision](https://static.nhtsa.gov/odi/tsbs/2025/MC-11017437-0001.pdf) | Direct link and original scope summary for the indexed U.S. vehicles | No permission identified for these uses | No permission identified for these uses |
| [Detroit Diesel 17 TS-13, August 2017](https://static.nhtsa.gov/odi/tsbs/2017/MC-10189084-9999.pdf) | Direct link, monitored-condition summaries, and exact applicability for the listed GHG14 DD13 engine models and MCM faults | No permission identified for these uses | No permission identified for these uses |
| [Detroit Diesel 01 29-17, January 2017](https://static.nhtsa.gov/odi/tsbs/2017/MC-10133580-9999.pdf), [Detroit Diesel 07 07-17, July 2017](https://static.nhtsa.gov/odi/tsbs/2017/MC-10156435-9999.pdf) | Direct links and original monitored-condition summaries for the indexed GHG17 DD5/DD8 faults, with MCM or CPC required according to the publication | No permission identified for these uses | No permission identified for these uses |
| [Mack GDC18-056, March 2018](https://static.nhtsa.gov/odi/tsbs/2020/MC-10173133-0001.pdf#page=1), [Volvo Buses RD18-002, July 2018](https://static.nhtsa.gov/odi/tsbs/2020/MC-10175350-0001.pdf) | Direct links and original coolant-level summaries for the paired OBD and SPN/FMI report in the cited GuardDog Connect and Volvo Buses contexts | No permission identified for these uses | No permission identified for these uses |
| [Mack FSB 293-007, release 03, July 2012](https://static.nhtsa.gov/odi/tsbs/2012/SB-10044962-1193.pdf), [Prevost MI20-07, August 2020](https://static.nhtsa.gov/odi/tsbs/2020/MC-10179417-0001.pdf) | Direct links and original summaries limited to the indexed MID/PID or MID/SID/FMI entries and configurations | No permission identified for these uses | No permission identified for these uses |

The link index stores identifiers and applicability facts. It ships no OEM excerpts, images, part-number tables, or procedures. The commercial workflow uses its existing source-use gate. Before enabling any additional use, record the permission and permitted operations for the specific edition in the source registry. Review was based on the documents' publisher notices and the NHTSA program description.

| Additional reviewed edition | Public Assistant | Commercial display, API and white-label delivery | Document ingestion and AI training |
| --- | --- | --- | --- |
| [Mazda 07-005/24, October 2024](https://static.nhtsa.gov/odi/tsbs/2024/MC-11009632-0001.pdf) | Direct link and original summary for the indexed center vent symptom and production limits | No permission identified for these uses | No permission identified for these uses |
| [Subaru 16-151-24R, July 2025 revision](https://static.nhtsa.gov/odi/tsbs/2025/MC-11023499-0001.pdf#page=22) | Direct link and original summary for the indexed Ascent symptom and diagnostic reference | No permission identified for these uses | No permission identified for these uses |

### First multi-manufacturer pilot

Start with code interpretation and next-check decisions for no-start and charging, misfire and fuel trim, cooling, and emissions. Use a bounded sample of open references to discover definitions and supporting evidence. Validate candidate definitions against primary sources, then cache the approved facts and applicability using the existing knowledge pipeline. Source rights for consumer display, B2B redistribution, evaluation, and training are recorded independently. No bulk import is needed to begin.

Recruit an independent technician reviewer and a shop able to share a small, de-identified set across several makes and powertrains. Capture year, make, model, engine, symptoms, codes and freeze-frame readings when available, what was tested, the confirmed finding or unresolved outcome, and the post-repair verification if performed. Record permission for each intended use. Keep customer identifiers and raw VINs out of the evaluation edition.

Compare the same held-out cases against a general-model baseline and the Assistant with evidence retrieval. Measure correct interpretation, the next check, escalation accuracy, unsupported part recommendations, and fitment. The [review workflow](mechanic-case-review.md) and [specialization plan](mechanic-specialization.md) describe edition preparation and release gates.

### Reliability classes

Each imported assertion receives one source class, independent of confidence:

1. `MANUFACTURER_AUTHORIZED`: authorized OEM publication or contracted feed for the exact market/configuration.
2. `REGULATORY_SUBMISSION`: NHTSA-published manufacturer submission, recall or communication.
3. `LICENSED_INDUSTRY`: contracted ACES/PIES, MOTOR or supplier feed with known version.
4. `REVIEWED_ENGINEERING`: reviewed general engineering relationship derived from a cited permissive source.
5. `COMMUNITY_VERIFIED`: attributed OBDb or comparable community evidence with revision and validation notes.
6. `OBSERVATIONAL_SIGNAL`: complaint, owner symptom or other unverified report; never sufficient by itself for a diagnosis.
7. `AI_EXPLANATION`: generated prose only; prohibited as a factual evidence source.

Confidence describes support for one assertion. Reliability class describes the source's authority. Neither may be promoted automatically by combining many low-authority reports.

## Source registry contract

Before an adapter can run, a `KnowledgeSource` record must capture:

- stable source code, owner, source class and adapter version;
- license identifier, license URL, review owner and review date;
- commercial use, internal derivation, consumer display, API redistribution, white-label redistribution and AI-training permissions as separate states;
- attribution text and placement requirement;
- permitted record types, markets and vehicle scopes;
- cache/retention limit, update cadence, deletion-on-termination rule and access status;
- source revision/checkpoint, last successful synchronization and content hash policy;
- whether normalized facts, identifiers, excerpts, full documents or only links may be stored;
- reliability notes, known limitations and escalation contact.

An adapter defaults to `BLOCKED` if any required right is unknown. Runtime recommendations may only read assertions whose source is active, whose intended delivery channel is permitted and whose applicability has not expired.

## Normalized PostgreSQL knowledge graph

Use relational adjacency and join tables in the existing PostgreSQL database. PostgreSQL recursive CTEs are sufficient for bounded hierarchy and dependency traversal; no separate graph database is justified.

### Reuse current identities

- `Make`, `Model`, `ModelVariant` remain vehicle identity roots.
- `ModelEngineeringProfile` remains the configuration projection until benchmark queries prove a more granular configuration entity is required.
- `PartCategory` and `PartComponentType` remain system/component catalog identities.
- `MaintenanceRule` and `MaintenanceRulePart` remain scheduled-service roots.
- Current fitment, provider, part and service-history models remain systems of record.

### Additive knowledge models proposed after fixture validation

| Model | Purpose | Important fields / edges |
| --- | --- | --- |
| `KnowledgeSource` | Rights and provenance registry | rights matrix, source class, adapter/version, retention, checkpoint, active/block state |
| `KnowledgeAssertion` | Atomic evidence-backed fact | subject type/id, predicate, typed value/unit, applicability id, source id, source locator, valid dates, confidence, review state, superseded-by |
| `VehicleApplicability` | Reusable configuration predicate | make/model/variant, years, market, engine, transmission, drivetrain, body, equipment, inclusion/exclusion and unresolved fields |
| `MechanicalNode` | Non-commerce system/subsystem/component identity | kind, canonical key, parent system, mapped `PartCategory`/`PartComponentType`, aliases |
| `MechanicalRelationship` | Directed engineering edge | source/target node, relationship type, conditions, effect, applicability, evidence assertions |
| `FailureMode` | Canonical possible failure | affected node, prerequisites, severity class, exclusions, applicability, evidence |
| `SymptomDefinition` | Canonical observable symptom | observation channel, unit/range vocabulary, owner-observable flag |
| `FailureModeSymptom` | Hypothesis relationship | likelihood band, required conditions, contradiction rules, evidence; never a diagnosis alone |
| `InspectionRule` | Verification requirement | target failure, prerequisites, safety class, ordered checks, measurement criteria, outcome vocabulary, evidence |
| `ServiceProcedure` | Versioned authorized service definition | operation, applicability, prerequisites, safety class, ordered-step references, source revision, evidence and display rights |
| `ServicePartRequirement` | Procedure-to-component/part edge | component type/part, quantity/unit, required/optional, specification, supersession, fitment evidence |
| `KnowledgeConflict` | First-class disagreement | assertion ids, conflict type, resolution state, reviewer, rationale and chosen assertion |

Do not put narrative source documents or opaque copied payloads into these tables. Store normalized assertions, source locators, hashes and only those short excerpts the recorded rights permit. Existing source-specific evidence rows can project into `KnowledgeAssertion`; migrate them only if query and governance benefits are proven.

### Relationship vocabulary

Start with a closed, versioned vocabulary:

- hierarchy: `CONTAINS`, `PART_OF`;
- engineering: `DEPENDS_ON`, `DRIVES`, `COOLS`, `LUBRICATES`, `SEALS`, `MEASURES`, `CONTROLS`, `COMMUNICATES_WITH`;
- failure propagation: `DEGRADES`, `CAN_TRIGGER`, `CAN_DAMAGE`, `INHIBITS`;
- service: `INSPECTS`, `SERVICES`, `REQUIRES_COMPONENT`, `REQUIRES_TOOL`, `SUPERSEDES`;
- parts: `REPLACES`, `ALTERNATIVE_TO`, `INCOMPATIBLE_WITH`, `REQUIRES_SUPPORTING_COMPONENT`.

Every edge has applicability, evidence and review state. Generic engineering edges may not silently become model-specific edges.

## Bounded importer plan

All importers implement `discover -> normalize -> validate -> stage -> review/publish`, use stable idempotency keys, and write one source checkpoint only after a successful transaction. They must expose request count, changed assertions, rejected rows, conflicts, cache hits and last checkpoint to the existing admin tooling.

### 1. NHTSA identity adapter

- Decode only a requested VIN or explicitly queued model configuration.
- Cache normalized results by input and source version; do not poll.
- Stage field-level assertions with raw field locators and ambiguity states.
- Re-run only on source revision, manual refresh, missing identity or a relevant vehicle-history change.

### 2. NHTSA safety adapter

- Import recalls and communication metadata incrementally by changed date/campaign identifier.
- Store authoritative source URLs and normalized applicability; fetch document content only when a permitted assertion requires review.
- Aggregate complaints offline as observational signals; never attach raw complainant data to a consumer vehicle.

### 3. OBDb adapter

- Maintain a source allowlist at repository/file/license revision level.
- Store OBDb-derived definitions in a separable namespace with mandatory attribution.
- Import a single requested make/model/year range, not the organization in bulk.
- Block publication until commercial notice and share-alike delivery obligations are satisfied.

### 4. Reviewed engineering adapter

- Do not execute Chrono or Modelica in the request path.
- Engineers manually promote reviewed concepts, dimensional rules and test scenarios with citations and unit tests.
- Simulation, if later justified, runs offline for benchmark research and cannot create a vehicle-specific recommendation without independent validation.

### 5. Licensed industry adapters

- Implement ACES/PIES, MOTOR, manufacturer and supplier adapters behind the same contract only after source approval.
- Keep each provider's identifiers and licensed facts separable for audit, export control and contract termination.
- Prefer incremental provider versions/deltas; never duplicate entire documents when a locator and normalized permitted fact suffice.

## Deterministic recommendation pipeline

1. Resolve the vehicle configuration and explicitly list unresolved attributes.
2. Select active assertions whose applicability matches without guessing.
3. Evaluate maintenance due state from authoritative rules plus vehicle mileage/time/operating history.
4. Treat reported symptoms as observations and produce possible causes only when each includes a verification inspection.
5. Evaluate component dependencies, installed modifications, exclusions and fitment.
6. Resolve conflicts by source authority, specificity, publication revision and human review—not by AI or record count.
7. Abstain with `NEEDS_INFORMATION`, `CONFLICTING_EVIDENCE` or `UNSUPPORTED_CONFIGURATION` when required facts are absent.
8. Produce structured recommendations with assertion/evidence identifiers.
9. Allow AI to explain the deterministic result in plain language. AI cannot add a procedure, threshold, part, diagnosis, confidence or eligibility fact.
10. Derive eligible parts/service opportunities only after the technical recommendation is fixed.

Personalized results are cached by a fingerprint of configuration, relevant service history, installed components, applicable knowledge revisions and policy version. Non-personalized assertions and applicability resolutions use shared caches. No session polling or per-page recomputation is required.

## Manufacturer-specific adapter contract

Each manufacturer adapter must declare:

- authorized markets, model years, VIN/configuration selectors and data products;
- authentication and request budgets without exposing credentials;
- source version/checkpoint and idempotency behavior;
- supported assertion types and required applicability granularity;
- rights for storage, display, API delivery and white-label tenants;
- supersession, correction, revocation and termination handling;
- provenance locators and attribution presentation;
- fixture coverage and an explicit unsupported-configuration result.

The shared domain receives normalized assertions, never provider-specific response objects. A manufacturer-branded subdomain may filter and present the same governed knowledge; it may not bypass evidence or authorization rules.

## Unknowns and conflicts

Unknown values are stored as unknown, not inferred defaults. Conflicts remain queryable and suppress action when they affect safety, fitment, procedure, interval or specification. Required states are:

- `UNSUPPORTED_CONFIGURATION`: no applicable authoritative rule;
- `INSUFFICIENT_EVIDENCE`: a candidate relationship lacks the required evidence class;
- `CONFLICTING_EVIDENCE`: applicable active assertions disagree;
- `STALE_SOURCE`: refresh or review deadline exceeded;
- `RIGHTS_BLOCKED`: technical content exists but the delivery channel is not permitted;
- `NEEDS_INSPECTION`: a hypothesis requires a defined verification step;
- `HUMAN_REVIEW_REQUIRED`: source or safety policy prohibits automatic publication.

Admin tools must show both sides of a conflict, their source rights, applicability and revisions. Resolution creates a reviewed decision; it does not delete contrary evidence.

## Independent benchmark plan

Create versioned fixtures before schema migration or public claims. Initial scenarios must cover:

- stock vehicle with complete authoritative configuration and maintenance history;
- incomplete VIN/configuration and ambiguous equipment;
- mileage-due and time-due maintenance with documented completion;
- harsh-use modifier with and without supporting history;
- owner symptom with multiple plausible causes and required inspections;
- provider-confirmed finding with traceable evidence;
- installed modification that changes a dependency or part applicability;
- conflicting OEM/licensed/community assertions;
- recall or communication applicable by model but unresolved at VIN level;
- unsupported model/market/year that must abstain.

Measure exact applicability, false-action rate, correct abstention, evidence resolution, conflict detection, stale-data behavior, deterministic repeatability, query count and latency. A domain expert independent of the rule author must approve expected outcomes. Claims must remain “pilot” or “decision support” until independently validated across representative manufacturers, configurations and failure classes.

## Implementation sequence and gates

### Phase A — governance and fixtures

1. Approve the source registry fields and rights vocabulary.
2. Record source-owner/legal decisions for each intended delivery channel.
3. Build synthetic benchmark fixtures against the existing pure mechanic contracts.
4. Define measurable abstention and false-action thresholds.

**Gate:** no production importer or new knowledge table before fixtures and rights states are approved.

### Phase B — minimal relational foundation

1. Add `KnowledgeSource`, applicability, assertion and conflict models on an isolated Neon branch.
2. Add only the minimum mechanical nodes/edges proven by benchmark queries.
3. Project existing engineering, maintenance and parts evidence without destructive migration.
4. Verify indexes and query plans with bounded representative data.

**Gate:** additive migration, rollback plan, existing regression suite and query-budget review pass.

### Phase C — NHTSA pilot

1. Implement vPIC on-demand identity import.
2. Add bounded recall and manufacturer-communication metadata import.
3. Add complaint aggregates only for internal hypothesis discovery.
4. Expose importer status and source conflicts in admin tools.

**Gate:** request budgets, cache effectiveness, provenance completeness and zero unsupported diagnosis fixtures pass.

### Phase D — mechanical knowledge pilot

1. Add reviewed system/component relationships and failure/inspection fixtures.
2. Connect maintenance rules to applicability and completed lifecycle history.
3. Connect authorized service requirements to component types before specific purchasable parts.
4. Run independent review for one narrow manufacturer/model/system slice.

**Gate:** expert-reviewed benchmark and explicit unsupported coverage; no enterprise-grade accuracy claim.

### Phase E — licensed and manufacturer adapters

1. Negotiate ACES/PIES, MOTOR, OEM and supplier rights based on actual product channels.
2. Implement one adapter at a time with isolated provenance and deletion controls.
3. Validate fitment and service recommendations independently before expanding coverage.

**Gate:** contract, security, rights, benchmark and operational review per adapter.

## Licensing questions requiring written answers

- May normalized facts and identifiers be stored after the subscription or contract ends?
- May source-derived results be displayed to consumers, mechanics, manufacturers and white-label tenants?
- May the data or derived output be returned through an enterprise API?
- What attribution, source-link and copyright notices are mandatory?
- Are excerpts, diagrams, procedures, labor times or full documents allowed, and for how long may they be cached?
- May data be transformed into relationships, applicability rules, benchmarks or model features?
- Must adapted or combined datasets be offered under share-alike terms?
- What update, correction, audit, deletion and breach-notification obligations apply?
- Are markets, makes, models, user counts, request volumes or subdomains contract-limited?
- Does a supplier or OEM authorize SupercarDash to describe the integration as official or white-label?

Until these answers are recorded, the relevant source remains `BLOCKED`.

## Definition of done for the foundation

- Every recommendation fact resolves to active evidence and a permitted delivery channel.
- Every rule has explicit vehicle applicability and an unsupported outcome.
- Every possible cause has a verification inspection; every confirmed finding has provider evidence.
- Maintenance recommendations account for relevant completed history without treating missing records as missed work.
- Service requirements map to component types and only then to independently verified fitment/parts.
- Conflicts, stale sources and rights blocks are visible and suppress unsafe action.
- Importers are incremental, idempotent, request-budgeted and observable.
- Shared knowledge is cached; personalized intelligence changes only with relevant history/configuration/knowledge revisions.
- No source documents are bulk duplicated without explicit rights and operational need.
- Independent benchmarks pass before expanding coverage or accuracy claims.
