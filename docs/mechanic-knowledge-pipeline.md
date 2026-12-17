# Mechanic knowledge pipeline

The source registry records a publisher, URL, source revision, license, rights approval, permitted channels, and optional organization scope. Reviewed rules map an exact catalog model, year range, optional market, variant and confirmed equipment, and normalized symptom code to a possible cause or inspection. The rule stores where to verify the evidence and a finite review period. The engine returns the reviewed inspection with its evidence. Fitment and commercial decisions remain in the existing parts services.

## Stage public recall references

```sh
node --import tsx scripts/stage-mechanic-recalls.ts Acura RDX 2012
```

The preview queries the existing NHTSA model-year adapter. An explicit `--apply` writes the model-year key, campaign identifiers, adapter version, and check timestamp to the configured database. A matching checkpoint less than 24 hours old skips the network request. An upstream failure leaves the existing checkpoint intact. The bounded source adapter returns at most 25 references, so a staged list is an inventory of references for review. Use the NHTSA VIN recall workflow separately for individual vehicle status. [NHTSA datasets and APIs](https://www.nhtsa.gov/nhtsa-datasets-and-apis) · [NHTSA VIN recall lookup](https://www.nhtsa.gov/recalls)

This importer stages identifiers and vehicle lookup metadata. It does not store bulletin bodies, VINs, or repair instructions. A staging record grants no permission to use the material in a diagnostic rule or a training dataset.

## Publish independently reviewed knowledge

Prepare a private JSON bundle with these sections.

| Section | Required information |
| --- | --- |
| `source` | A stable lowercase `code`, `revision`, publisher `name`, shareable HTTPS `url`, `sourceType`, `license`, `rightsReference`, `organizationId` or null for public scope, and explicitly permitted `approvedUses`. |
| `review` | `author`, independent `reviewer`, `reviewReference`, `reviewedAt`, and `validUntil`. Use timestamps with timezone offsets and retain the actual sign-off. |
| `rules` | Up to 50 entries with `code`, `modelId`, `yearFrom`, `yearTo`, `marketCode` and `variantId` or null, optional equipment requirements as the `equipmentCodes` array, lowercase `symptomCode`, `kind`, `priority`, `title`, `verificationCheck`, and `evidenceLocator`. |

Source types are `OEM`, `SERVICE_PROVIDER`, `PART_MANUFACTURER`, and `TRUSTED_REFERENCE`. Permissions are `CONSUMER_DISPLAY`, `MANUFACTURER_DISPLAY`, `B2B_DISPLAY`, `B2B_API`, and `TRAINING`. Rule kinds are `POSSIBLE_CAUSE` and `SUGGESTED_INSPECTION`. The lookup requires an exact model match and a known year. Rules that require a market, variant, or equipment also require those facts from the caller’s verified vehicle context. Factory equipment fields alone do not qualify as confirmation of installed equipment.

```sh
node --import tsx scripts/import-reviewed-mechanic-knowledge.ts /secure/reviewed-knowledge.json
```

The default command validates the file. After someone verifies the underlying rights and review, a database operator can add `--apply` to publish the source and its rules in one transaction. Replaying the same revision adds no rows. An active revision remains the controlled reference until an operator retires it with a recorded change through database operations. Do not edit a published rule in place. Use a new revision and preserve the earlier record for audit.

## Release gate

The enterprise evaluation route passes the authenticated organization to the Prisma adapter. The mechanic benchmark gate prevents production execution while independently reviewed coverage is pending. Synthetic integration tests call the same deterministic policy and repository directly on an isolated database. OBDb signal definitions and Chrono or Modelica-derived examples remain separate source tracks. Register their exact licenses and reviewed scope before adding them to any approved bundle. The new tables do not mark any make or system as verified.

## Knowledge Studio and the assertion graph

The catalog owns make, model, variant, component type, part, compatibility and supersession identities. Engineering profiles supply model-level context. Existing diagnostic rules and measurement limits own configuration-specific decisions. The graph joins these assets by canonical IDs. Each edge has a direction, polarity, source revision and locator, scope, conditions, allowed uses, author and review state. PostgreSQL provides the search index, transactions and bounded relationship lookups.

A read-only Neon catalog inspection found approximately 1,010 model engineering profiles, 4,943 model-to-part applicability records, 277 component types and seven part-type relationships in PostgreSQL's table statistics. Those estimates describe inventory. A vehicle-specific conclusion still requires applicable, permitted evidence. No customer records were copied for this implementation.

### Source decisions

| Source | Accepted input | Conditions for use |
| --- | --- | --- |
| Modelica Standard Library v4.1.0 | Pinned engineering relations with assumptions, inputs and outputs | Current registry grants internal review. Preserve the release's BSD notices and applicable exceptions for any later distribution. [License](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/LICENSE) |
| Project Chrono 9.0.0 | Pinned mechanical principles from selected project files | Internal review with source paths. Verify file-level notices and third-party exclusions before expanding rights. [Project license](https://github.com/projectchrono/chrono/blob/9.0.0/LICENSE) |
| VehicleInterfaces | Interface and subsystem vocabulary candidates | The project lists BSD-3-Clause. Pin the exact file and revision and retain its notices before ingestion. [VehicleInterfaces](https://github.com/modelica/VehicleInterfaces) |
| ASE | Original concepts and task-index references across A1–A8 | Specification mapping only. No question-bank, training or redistribution rights have been assigned. [ASE series](https://ase.com/tests/ase-certification-test-series/) |
| NHTSA vPIC, recalls and manufacturer communications | Existing vehicle resolution, bounded campaign identifiers and links to communications | A decoded identity or a campaign association does not verify installed equipment, individual VIN status or repair applicability. OEM-authored documents need a separate rights decision. [vPIC](https://vpic.nhtsa.dot.gov/api/) · [NHTSA data](https://www.nhtsa.gov/nhtsa-datasets-and-apis) |
| OBDb and diagnostic references | Versioned, vehicle-specific signal candidates | Check the particular repository, file, license, units and configuration. Standardized and manufacturer-specific definitions need permission from their respective owners. [OBDb](https://github.com/OBDb) |
| BCcampus and ModEL | Existing chapter adaptations and task links in the internal queue. Six circuit-law relationships have explicit channel permissions and attribution. | The circuit-laws import includes only original adaptations of author-written prose. It excludes diagrams, exercises and linked media. [Circuit laws](https://opentextbc.ca/basicmotorcontrol/chapter/ohm-and-watt/) · [Meter use](https://opentextbc.ca/basicmotorcontrol/chapter/meters/) · [ModEL](https://ibiblio.org/kuphaldt/socratic/model/mod_introinst.pdf) |
| Army TM 9-8000 | Existing 780-page internal archive and separately bundled civilian theory subset | The existing archive grants internal review. In graph mode, customer and provider retrieval uses explicitly published channel-authorized evidence. |
| OEM, MOTOR, ACES/PIES, suppliers and enterprise partners | Contract-specific operations, fitment, supersession, service specifications and outcome codes | Register the permitted tenant, revision and channels. Provider processing, customer display, shared learning and training require separate grants. |

### Incremental acquisition and review

Apply the additive migration in an isolated database and set its `DATABASE_URL` explicitly. Preview the import, then apply the same batch. Replays skip previously staged assertions. Both educational import commands use the same chapter revision and content digest, so either command can run first.

```sh
node --import tsx scripts/import-engineering-graph.ts
node --import tsx scripts/import-engineering-graph.ts --apply
```

Set `MECHANIC_KNOWLEDGE_GRAPH=1` on the isolated application and set `KNOWLEDGE_REVIEWER_IDS` to the authenticated user IDs of designated reviewers. Admins work at `/admin/knowledge`. Filter by source and review the evidence, scope and conditions. An admin with reviewer authority can independently sign off machine-authored imports. Manually authored corrections require a different reviewer. Approval, publication, and whole-source withdrawal are separate operations. Withdrawing a source removes its graph results on the next read. Correct a published claim by creating a new revision. Its predecessor stays visible until the replacement is published.

For AI-assisted classification, select a permitted registered excerpt and supply a bounded structured proposal or use a configured local model. An excerpt key binds the proposals to stored text and a source locator. Each quotation must occur in the excerpt, and all model proposals enter internal review. The offline adapter accepts a JSON object with `source`, `revision`, `model` and `excerpts`. Each excerpt supplies `key` and a `claims` array of `subject`, `predicate`, `object` and `quote`. It requires `AI_EXTRACTION`.

```sh
node --import tsx scripts/import-mechanic-proposals.ts /secure/proposal-batch.json
```

The graph serves conditional explanations and exact symptom-to-inspection links. The existing safety and mechanic recommendation policies own the final decision. Provider context requires an additional grant. The partner pilot accepts only permitted public knowledge with a test credential. Production-key mechanic evaluation also checks the existing benchmark gate. Parts evaluations may supply `operationId` alongside a verified `partId`. The graph follows the operation's documented component or product requirement and directional substitution references. Every offered alternative needs a source-verified active catalog listing and its own verified vehicle fitment.

Outcome intake is opt-in by source and tenant. A bounded admin import reads existing enterprise outcome codes without copying inquiry text, prices or VINs. Reported observations need independent verification. Turning a verified report into a proposal also requires a shared-learning grant. These proposals retain their source's tenant and begin in internal review.

### Measurement and release

Studio shows distinct concepts, task identifiers, and families. Its task counts distinguish index-only references from direct engineering relationships. On the local December 5, 2026 import, 522 assertions from seven source revisions were staged, including two AI proposals. They represented 41 foundation concepts, 101 problem families, and 133 of 569 task IDs. Of those tasks, 35 had direct relationships. Six assertions had permissions for both customer channels. All 522 required human review. A9, L1–L4, G1 and P2 have framework entries and need their own detailed intake.

Use the model lab with a separately reviewed, evaluation-only manifest. The reviewer assigns case areas and fixes thresholds before running the agents. Supply the three actual measured run files and a matching graph trace. The scorer reports exact answers, unsupported evidence and fitment, safety errors, turn-level reasoning, coverage, latency and estimated cost. Provider runs must use the same base model. Missing areas and missing ground truth remain visible.

```sh
node --import tsx scripts/mechanic-model-lab.ts score-knowledge-pilot /secure/reviewed-edition.json /secure/runs
```

The runs directory contains `deterministic.json`, `untuned-model.json`, `published-graph.json` and `graph-trace.json`. The trace records the edition SHA-256, graph revision, and each held-out case's evaluation areas and retrieved assertion IDs. Keep the owner's blind answer key outside extraction and retrieval. The local integration fixtures test access, publication and application behavior. Independent accuracy measurements require the reviewed holdout. Use those measurements before deciding whether to invest in learned ranking, fine-tuning or specialized graph infrastructure.

## Adaptive diagnostic pilot

The pilot reuses the PostgreSQL graph, family catalog and mechanic model lab. Knowledge Studio collects consented diagnostic events. The authenticated evaluation endpoint can exercise both agent profiles locally. Production promotion requires an independently graded evaluation.

### Where each kind of knowledge lives

| Responsibility | Authoritative implementation | Boundary |
| --- | --- | --- |
| Vehicle identity, taxonomy and engineering configuration | Prisma Make, Model, ModelVariant, ModelEngineeringProfile and component taxonomy | Variant-specific assertions require an existing variant. A changed or uncertain configuration withholds pathway reuse. |
| Working memory | Mechanic conversation replay, investigation state and observation binding | A new problem gets a new evidence binding. Selected vehicle identity can persist. The binding includes the active investigation, identity and model/variant IDs. |
| Private vehicle memory | Claimed-vehicle owner projection in vehicle-workspace | Reads up to eight service date/mileage records and eight modification names on an explicit owner lookup. The pilot withholds factory pathways on modified vehicles. History has no automatic vote on a fault. |
| Semantic memory | Versioned MechanicAssertion and MechanicKnowledgeSource | Graph predicates link architectures, assemblies, functions, dependencies, failures, codes, tests, quantities, specifications, repair operations and service requirements. Existing fitment and interchange repositories own product compatibility. A repair inquiry still needs a separately verified fitment decision. |
| Episodic memory | MechanicDiagnosticEpisode and the existing commercial outcome registry | One opaque repair event per tenant across contract revisions. A scoped variant, family, hypothesis, observation and test IDs accompany the disposition. Commercial transactions stay in the existing outcome registry. |
| Procedural memory | Source-backed diagnostic families compiled to content-addressed skills | Each digest covers architectures, requirements, branches, measurements, actor, safety guidance, sources and ranking policy. A changed skill requires a new release assertion. |

The catalog has 101 families, 216 candidate hypotheses and 131 defined checks. Three families include an owner-observation step: unequal vent temperature, interrupted plug-in charging and AC-only charging failure. The existing consumer agent also supplies symptom guidance. Most catalog checks require a technician, which limits direct owner pathway reuse.

### Routing and evidence

The pilot first checks audience capabilities, urgent symptoms and the active vehicle. It ranks a hypothesis using observed support, contradiction, source quality and independently confirmed history. Configuration applicability, engineering verification, permissions and freshness control branch eligibility. Test priority uses the number of remaining hypotheses a check can distinguish and its effort class. Heuristic points are internal.

A family becomes eligible for reuse after a human publishes a channel-authorized `family:<id> VALIDATED_PATHWAY skill:<digest>` edge scoped to the exact variant. Review all referenced technical content and rights for that channel. Release age is limited to one year in this pilot. The release itself must have no extra free-text conditions. Individual check prerequisites still require confirmation. Ambiguous or conflicting findings defer reuse. Two independently eligible families can compose if their systems match or are related. A technician can see conditional repair operations only when a verified current test supports the hypothesis and a variant-specific published edge gives the conditions.

The operator-only `ADAPTIVE` mode on `/api/account/mechanic-provider-evaluation` accepts `organizationId`, `investigation` and optional `executeProvider`. It requires the existing same-origin, authenticated admin, workspace membership and idempotency checks. Tenant context comes from the authorized workspace. Provider execution defaults off. With execution enabled, a provider-eligible inquiry uses the existing reservation and settlement ledger. Actual provider tokens and latency are separate from commercial licensing units. Pilot traffic creates no new subscription tier. The ordinary consumer and partner entry points keep their existing rollout.

### Feedback, review and withdrawal

In Admin → Knowledge Studio → Diagnostic experience, record a reference to actual, documented consent, its expiry, permitted uses and a stable repair-event UUID. The source contract and the individual event must both permit the intended use. The input accepts catalog identifiers. Owner reports, inferred hypotheses and technician findings retain their origin. Independent confirmation requires a different designated reviewer, a relevant recorded test and an independent evidence reference. A reviewer must inspect the underlying evidence and establish the technician's qualifications. Source and consent references are operator attestations.

Withdrawn consent deletes the scoped events across source revisions and leaves an opaque withdrawal digest that rejects a replay. Expired events immediately lose retrieval eligibility. The operator purge removes up to 250 expired records per run. A tenant's aggregate is visible only to that tenant with the correct grants. Repeated evidence references count once. The pilot gives at most one point for recurring corroboration, only when the current vehicle already supplies support. Positive history must overlap the current branch’s validated observations. Opposing evidence and independently reviewed unsuccessful repairs withhold pathway reuse.

The recurring-findings view shows a page of up to 100 eligible events with unresolved investigations, corroboration, conflicts and candidate relationships. Its suggestions are private review leads. For a lasting revision, corroborate a lead against an independently licensed engineering source, stage it in Studio, obtain separate human approval, evaluate and publish. Revoke the source or publish a corrective revision to withdraw a pathway. Existing revisions retain their lineage. A live cluster over 250 events defers to offline review to avoid suppressing conflicting evidence through truncation.

### Local operation and evaluation

Run the following from the repository with a disposable loopback database for database-backed commands.

```sh
node --import tsx scripts/mechanic-model-lab.ts adaptive-skill unequal-vent-temperature
node --import tsx scripts/mechanic-model-lab.ts adaptive-replay CASE.json
node --import tsx scripts/mechanic-model-lab.ts experience-review FAMILY VARIANT ORGANIZATION
node --import tsx scripts/mechanic-model-lab.ts score-adaptive REVIEWED_MANIFEST.json STUDY.json
node --import tsx scripts/mechanic-model-lab.ts compare-adaptive-releases REVIEWED_MANIFEST.json EARLIER.json LATEST.json
```

For a replay, start with an audience, a tenant (null for consumer), identity, messages and an empty candidates array. The tool returns the investigation binding. Attach independently established findings, prerequisites and a matching binding to test a specific skill. `adaptiveReplayInput` defines the structured contract. The CLI is a local operator tool. Use test data. The HTTP evaluator derives tenant scope and excludes the private-owner projection from its input.

The study schema requires a pinned dataset, grading-key digest, release, reviewer, prior exposure register and per-case generation, source and repair-event groups. The frozen key is SHA-256 of the JSON encoding of the ordered evaluation rows `[id, expected, evaluationRubric ?? null]`. Freeze it privately before execution. Run deterministic, untuned, graph, episodic, skill and adaptive arms on the same cases. A future tuned candidate has its own arm. Record actual input and output tokens, provider calls, end-to-end latency, retrieval reads and time, reused pathways, per-case technical/safety grades, and the evidence reference for each verified resolution. An unknown outcome leaves tokens per verified resolution undefined when none were verified. Record source edition and model revisions for each release.

The comparator checks prior exposure across all three grouping dimensions, repeated repair events, safety failures and per-case technical regressions. A complete study can qualify for independent release review. The operator must establish completeness of exposure records, freeze time, grader independence, representative sample size and truthful field outcomes. Automated comparisons and regression fixtures do not establish an ASE pass, field accuracy or margin improvement.

### Research decisions

| Research | Decision for SupercarDash |
| --- | --- |
| Case-based reasoning | Retrieve compatible experience, reuse a test pathway, revise after new measurements and retain consented evidence with its provenance. [Aamodt and Plaza](https://doi.org/10.3233/AIC-1994-7104) |
| Reflexion and ExpeL | Keep observations and feedback outside model weights. Recurrences and disagreements produce review leads. A generated explanation carries no independent evidence weight. [Reflexion](https://arxiv.org/abs/2303.11366) · [ExpeL](https://arxiv.org/abs/2308.10144) |
| Voyager | Compose content-addressed declarative skills. An allowlisted action, actor, preconditions and safety restrictions travel together. [Voyager](https://arxiv.org/abs/2305.16291) |
| FrugalGPT | Compare bounded provider reasoning and lower-cost pathways on identical held-out work. Use measured accuracy and cost per verified resolution before changing routing. [FrugalGPT](https://arxiv.org/abs/2305.05176) |
| Partly Interpreter 3 | Separate vehicle resolution, parts resolution and repair-workflow evaluation. Partly describes specialist annotation and reinforcement learning. Its reported benchmarks cover its own datasets and tasks. [Partly model overview](https://www.partly.com/us/interpreter-3) |

The next release decision requires reviewed variant pathways, an owner-graded blind A1–A8 edition and verified repair outcomes. Learned ranking, graph neural networks, distillation and parameter-efficient tuning remain research options once those datasets support a comparison.
