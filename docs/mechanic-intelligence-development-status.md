# Mechanic Intelligence development status

This status follows the December 2, 2026 consolidation plan. The [diagnostic coverage sprints](mechanic-diagnostic-sprints.md) describe the earlier consumer releases. Development branches require approval before merging or deploying.

| Sprint | Status | Delivered or remaining |
| --- | --- | --- |
| 1. Architecture and consolidation | Verified | Existing profiles now feed one capability policy. A dedicated retailer profile limits server-side parts dispatch, including provider tool proposals. The deterministic consumer can explain mechanics without a VIN and only exposes parts for explicit shopping. |
| 2. Mechanical foundation | Verified foundation | The 21 system guides now have contract-backed component, possible failure and inspection relationships for 15 representative systems. The consumer uses the linked inspection as its general starting check. |
| 3. Trusted sources | Verified increment | Retained cached vPIC identity, bounded recall staging, the public bulletin index, reviewed-rule retrieval and the cached diagnostic-code catalog. Added bounded, review-only complaint aggregation. Authorized maintenance and broader OEM rights remain data dependencies. |
| 4. Diagnostic progression | Verified in-session and after reload | Extracted reusable progression. The Assistant supports in-memory resume and an optional, expiring browser-tab checkpoint tied to the same viewer and vehicle. Account-wide and cross-device history remain open. |
| 5. Maintenance | Verified increment | The shared evaluator uses the latest documented event, flags conflicting odometer history, and withholds parts guidance for schedule-only results. Live maintenance still needs verified source-use permissions and exact configuration support. |
| 6. Orchestration | Admin evaluation verified | The existing Groq transport and quota ledger power an opt-in mechanic evaluation. One provider call can reorder approved secondary checks. Public mechanic answers remain deterministic pending evaluation. |

## Sprint 1 verification

Seven isolated ZIP tests passed. The integrated suite passed 587 unit tests and 42 browser/API tests, plus focused lint and a type-checked production build against the isolated development environment. A direct parts API test verified that a valid credential cannot dispatch a diagnostic request, and a caller cannot set a profile, grants, or tool plan. The rejected requests created no runs. Existing quota, tenant isolation, and developer workflows passed regression tests.

The retained consumer and synthetic retailer scenarios used zero provider calls for this verification. The test runs did not measure live provider latency or diagnostic accuracy. OEM bulletin metadata, scoped source links, and authored educational material are distinct from independently validated diagnoses. No new accuracy claim or commercial approval follows from these tests.

See the [trusted source assessment](mechanic-intelligence-source-assessment.md) for licensing and data dependencies, and the [case-review workflow](mechanic-case-review.md) for independent validation requirements.

## Sprint 2 verification

588 unit tests passed with focused lint and TypeScript checking. The component map uses original general summaries tied to existing system sources and omits model-specific specifications. The links describe systems and possible faults, with no independently verified repair outcomes. [ASE study guide](https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025_V2.pdf#page=4) · [NHTSA EV and hybrid system reference](https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles)

## Sprint 3 verification

590 unit tests passed with focused lint and TypeScript checking. An offline smoke request retrieved the 2012 Acura RDX complaint feed with a versioned aggregate. The adapter makes one bounded request per invocation and keeps narratives, VINs, identifiers, and small categories out of the output. The outputs are for source review and benchmark selection. They provide no diagnostic conclusions, prevalence estimates, or evidence of completed repairs. [NHTSA complaints API](https://www.nhtsa.gov/nhtsa-datasets-and-apis#complaints)

## Sprint 4 verification

590 unit and 43 browser/API tests passed, along with focused lint, TypeScript, and the production build. The browser scenario resumed an HVAC investigation and applied the new vent-temperature observation without asking for the earlier airflow observation again. The saved context is bounded and lives in the open page. It uses the same vehicle and viewer gate as the active conversation, with no additional database queries.

The browser-tab checkpoint is an explicit save of up to five observations for up to 24 hours. Reopening requires a fresh check through the existing navigation session endpoint and the same vehicle selection. The checkpoint strips VINs and common email and phone formats. Private Garage and VIN selections are ineligible. Resume rebuilds the assessment from the saved observations, and users can remove the checkpoint. There is no new server storage or provider call for this feature. The checkpoint remains tied to browser tab storage. A manually selected model may need to be selected again after reload.

The checkpoint increment passed 594 unit and 46 browser/API tests, plus focused lint, type checking, and the production build. Browser coverage includes continuation after reload, removal, a mismatched vehicle, a private Garage selection, and a stale navigation hint after logout.

## Sprint 5 verification

592 unit tests passed with focused lint and TypeScript. Calendar and mileage calculations use one documented service event where its readings are available. Conflicting service history results in a schedule summary and a request for history. The system does not infer an in-service date from the model year. The sandbox uses a synthetic schedule, and Prisma-backed maintenance retains unknown commercial rights until authorized sources are registered. Existing consumer maintenance estimates and alert behavior have their own callers and remain outside this timing change.

## Sprint 6 verification

The development-only `POST /api/account/mechanic-provider-evaluation` requires the opt-in `MECHANIC_PROVIDER_EVALUATION_ENABLED=true`, a same-origin session, a current site admin, an active workspace membership, and an `Idempotency-Key`. The request accepts `organizationId` and one bounded `message`. Vercel production rejects this endpoint. Eligible trials use the shared daily, minute, and concurrency limits and one atomic call reservation. Retries with the same key replay the stored run. The provider receives only the secondary check choices. The engine pins the first check, handles urgent cases directly, and falls back to deterministic guidance on provider failure or invalid selection.

The final branch passed 592 unit tests, 44 browser/API tests, seven mocked Groq integration tests, type checking, focused lint, and the production build. In a local warm sample of 500 deterministic evaluations, median time was 0.008 ms and p95 was 0.031 ms. Twenty mocked provider trials reserved 1,373 tokens per call and reported 100 synthetic tokens, with 0 ms median and 9 ms p95 adapter time. Those figures exclude production network and provider latency. The local browser test made zero live Groq calls.

The branch is ready for controlled consumer and internal provider evaluation. The mechanic benchmark gate still requires independently checked outcomes before commercial diagnostic release. Remaining dependencies include privacy-reviewed account-wide history, authorized maintenance schedules and broader OEM terms, independent diagnostic cases, and live provider effectiveness and latency. Commercial pricing and token billing were outside this work.

## Diagnostic evaluation increment

The [model lab](mechanic-training-and-evaluation.md#run-the-public-assistant-baseline) can evaluate the deterministic consumer path with its actual public code catalog, classify each visible outcome, and score one fingerprinted run. Comparisons flag individual cases that lost a correct question or abstention, even when aggregate counts are unchanged. The four synthetic held-out cases produced two exact matches, zero missed or false escalations, and zero parts browsing links. The remaining mismatches were a clarification where the rubric expected abstention and an inspection that depended on fictional case evidence unavailable to the public Assistant. These cases test the lab. They are not independently confirmed repair outcomes.

Verification included 597 unit tests, 46 browser/API tests, type checking, focused lint, and a production build. The offline run made no provider or database calls.

## Diagnostic conversation replay increment

The Assistant abstains when the owner explicitly says the symptom cannot be described and the report supplies no usable warning, code, or symptom. A later observation can start a new investigation or trigger an immediate safety response. The model lab replays ordered observations through the same investigation state machine and records each action and any parts browsing along the way. Final actions remain the independently reviewable targets in an authorized edition.

The original synthetic edition now scores three of four exact outcomes. The failed case still depends on fictional inspection evidence unavailable to the public Assistant. The new progression edition scores three of three, including a cooling escalation and an HVAC follow-up. Both runs recorded zero missed or false escalations and zero parts browsing links and used no provider or database calls.

Verification included 600 unit tests, 47 browser/API tests, type checking, focused lint, and a production build.

## Advanced Mechanic Intelligence

The public Assistant runs deterministic guidance and investigation replay in the browser. Its optional catalog request supplies code descriptions. The existing provider evaluation let a model choose from approved secondary checks and kept the owner’s symptom and operating conditions out of the prompt. The shared provider transport, quota ledger, capability policy, system guides, and model lab are the foundation for the next phase.

| Sprint | Scope and exit check |
| --- | --- |
| 1. Bounded reasoning | Evaluate the actual diagnostic fallback with the existing Groq transport under the development-only admin gate. Check reserved calls, redaction, deterministic safety priority, invalid-output fallback, and idempotent accounting. |
| 2. Mechanic 100 | Version the family, architecture, relationship, and evidence contracts. Record implemented coverage separately from planned coverage. |
| 3. Evidence and hypotheses | Rank candidates using versioned heuristic weights and expose supporting or contradictory evidence. Keep safety decisions independent. |
| 4. Investigation state | Preserve typed symptoms, measurements, test conditions, corrections, and findings across turns. Evaluate ownership and retention before adding persistence. |
| 5. Long-tail retrieval | Measure scoped lexical retrieval on held-out configurations and compare it with semantic or hybrid candidates before changing storage. |
| 6. Comparative evaluation | Assess hypotheses, checks, factual accuracy, and progression alongside latency and cost. Use independently reviewed and held-out cases. |
| 7. Training readiness | Produce a training edition after verifying rights, independent reviews, and held-out separation. Use comparative results to decide whether fine-tuning is justified. |

### Sprint 1 development evaluation

On a non-production instance, send the existing admin endpoint a same-origin `POST /api/account/mechanic-provider-evaluation` with an `Idempotency-Key`. The current admin must be an active member of the specified workspace, and `MECHANIC_PROVIDER_EVALUATION_ENABLED` must be enabled.

```json
{
  "organizationId": "your-development-workspace-id",
  "mode": "REASONING",
  "message": "My car makes a hollow hoot at low speed.",
  "observations": ["It happens after lifting off the throttle."]
}
```

Use synthetic or approval-cleared observations. The request accepts an initial report and up to two follow-ups. The server runs the same deterministic investigation used by the browser before considering a provider call. Eligible cases send bounded observations with VINs, common email and phone formats, and URLs removed. The mode uses at most one call and the shared ledger, including the administrator and rolling-minute limits. `MECHANIC_REASONING_MAX_TOKENS` defaults to 3,500. The existing request shape continues to run the secondary-check trial.

The model selects up to two systems from 15 existing general knowledge entries and chooses a next-step action. A server-side allowlist resolves those IDs to authored inspection checks, clarification questions, and reference links. It rejects unknown IDs, unsupported fields, and requests to change safety disposition. The API can return `REASONED`, `DETERMINISTIC`, or `FALLBACK`. The ledger records the result and usage using the trial revision and an empty input record. Public and commercial feature gates govern access.

The two synthetic model-lab editions scored six of seven exact final actions on the deterministic path, with zero missed or false escalations and zero parts links during diagnosis. These are regression fixtures. The development suite uses mocked Groq responses to check allowed decisions, redaction, reservation, and graceful fallback. Live model effectiveness, latency, cost, and independent repair accuracy require separately measured trials. [Groq structured output contract](https://console.groq.com/docs/structured-outputs)

### Sprint 2 Mechanic 100 foundation

Version 1.0.0 allocates 100 diagnostic families across 16 existing systems. Eight families have publisher-backed engineering entries and 92 are planned. All eight are awaiting independent technician review. The initial selection extends areas where the Assistant already has checks or measurement workflows. The allocation is an engineering plan informed by ASE task categories. Repair prevalence requires authorized repair data and technician review. [ASE task categories](https://www.ase.com/uploads/ASE_Automobile_Study_Guide_2025.pdf#page=3)

The starter entries cover no crank, slow crank, overnight 12-volt discharge, cold-start cylinder misfire, repeated coolant loss, brake-pedal pulsation, unequal vent temperatures, and interrupted plug-in charging. Each relates a family to the existing system taxonomy and records architecture and equipment prerequisites, candidate causes, supporting and contradictory observations, safe checks, and criteria for verification and escalation. Publisher links carry edition and scope. Independent repair outcomes, provider training rights, and commercial permissions are separate requirements.

Run `node --import tsx scripts/mechanic-model-lab.ts coverage` for coverage by system. The catalog is available to the application and benchmark layers through typed identifiers for development. Sprint 3 can use the candidate and test relationships for ranking after deterministic safety and applicability checks.

### Sprint 3 evidence and hypothesis ranking

Mechanic 100 version 2.0.0 assigns stable IDs to supporting and contradictory observations for the eight source-backed families. Ranking version 1.0.0 requires a compatible powertrain, confirmed family prerequisites, and relevant case evidence. The application checks the diagnostic grant and replays deterministic safety before ranking. A stopped or unscoped investigation returns a state explaining what is needed.

| Evidence basis | Supporting points | Contradictory points |
| --- | ---: | ---: |
| Reported symptom | 2 | −3 |
| Reported test result | 3 | −4 |
| Verified test result | 6 | −8 |

Points are internal heuristics. The result identifies the observations behind each assessment, the relevant checks, and the reference IDs. Duplicate observations count once. Supporting and contradictory facts together mark a hypothesis as mixed. Applicable candidates with current support may receive one extra point for a primary reference and one for a trusted, independently reviewed historical outcome. History alone cannot establish support. The repository currently supplies no independently reviewed historical outcomes.

Run `node --import tsx scripts/mechanic-model-lab.ts ranking-baseline` to reproduce the synthetic regression. All ten scenarios matched their expected state. Across the six rankable scenarios, the weighted service chose the authored expected leader six times and catalog order chose it twice. Four controls covered safety, missing and incompatible configuration, and missing evidence. The benchmark uses deterministic fixtures and makes zero model or database calls. Live diagnostic ranking depends on the structured evidence state planned for Sprint 4 and independent evaluation.

### Sprint 4 structured investigation state

The Assistant now maintains a versioned record of up to 12 reports for the active investigation. It records the selected vehicle, raw scanner tokens, owner-reported repair notes, battery readings and test conditions, HVAC readings and setup, outstanding question, applicable evidence links, and safety disposition. The battery and HVAC parsers are shared with deterministic guidance. A correction or retest marks which measurement set is current and keeps the older report in history. When a supported measurement check is pending, relevant earlier readings and setup can be used after they leave the recent-message window.

The explicit browser-tab save now replays up to 12 redacted reports. The saved record contains the bounded report text, viewer and selection scope, and timestamp. Existing checkpoints still open within the original 24-hour window. Private selections keep their earlier storage restrictions. The provider preview stays bounded to an initial report and two follow-ups.

The ranking application reads safety from the shared investigation state. Verified test results, rejected findings, and authorized historical outcomes still need a trusted evidence input before live ranking can use them. Browser checks cover a vent reading supplied before a long follow-up and used after a tab reload.

### Sprint 5 scoped technical retrieval

The public bulletin index now finds entries by make and model before checking year, symptom or code, and applicability. The initial long-tail rules require several matching symptom clues and check for conflicting observations. The existing safety rules still run first. A possible match asks for the missing details, and confirmed production exclusions suppress the reference.

| Reference | Indexed scope |
| --- | --- |
| [Mazda 07-005/24, October 2024](https://static.nhtsa.gov/odi/tsbs/2024/MC-11009632-0001.pdf) | U.S. 2024 CX-90 and 2025 CX-70 with differing driver/passenger or left/right center vent temperatures. Checks the two exclusive VIN cutoffs and the published build dates. |
| [Subaru 16-151-24R, July 2025, diagnostic results](https://static.nhtsa.gov/odi/tsbs/2025/MC-11023499-0001.pdf#page=22) | U.S. 2023–24 Ascent with shudder while braking and the A/C on. The link supports a check of the symptom and related data. Service or repair eligibility requires Subaru confirmation. |

Retrieval uses the existing local reference index. The tests cover missing and conflicting configuration details, both sides of the production cutoffs, contradicted operating conditions, a mismatched selected vehicle, and an urgent braking report.

### Sprint 5 retrieval wording benchmark

Run `node --import tsx scripts/mechanic-model-lab.ts retrieval-baseline` for the synthetic fixture comparison. Both runs use the same catalog, safety checks, vehicle identity, and applicability rules. The second run also maps common symptom paraphrases for the scoped lookup. Explicit original-sale location is recognized in both runs. Current vehicle location and assembly location remain separate facts.

| Lookup | Exact outcomes | Missed expected references | Incorrect references |
| --- | ---: | ---: | ---: |
| Literal symptom wording | 19/25 | 6 | 0 |
| Normalized symptom wording | 25/25 | 0 | 0 |

The fixtures exercise switching conditions, negated symptoms, rear vents, production exclusions, and unconfirmed markets. They use authored scenarios from two bulletin groups. The comparison measures retrieval behavior against these fixtures. Independent held-out cases and semantic or hybrid comparison remain open. The lookup runs locally using the existing index.

### Sprint 6 detailed progression grading

The model lab now grades the action, question category, and expected or unsupported next checks at each rubricked turn. The independent review workflow can attach this rubric to held-out cases. The original edition format and final-action scoring remain supported, and detailed rubrics stay out of model inputs.

The deterministic baseline matched all seven detailed turns across three synthetic scenarios. A controlled comparison kept all three final decisions and changed two earlier turns. It exposed a delayed safety escalation, an unnecessary question, a missing check, and two unsupported check suggestions. These fixtures verify the grader. [Model lab and replay instructions](mechanic-training-and-evaluation.md)

### Sprint 6 hypothesis and observation grading

The rubric now records which observations were available on each turn, which hypotheses may be considered or prioritized, and whether an observation supports or contradicts each hypothesis. The scorer distinguishes missing traces from explicit abstention and flags later evidence used too early, reversed links, omitted evidence, and unsupported hypotheses.

One controlled synthetic HVAC case scored two reasoning turns. The structured ranker withheld hypotheses at the first graded turn and correctly linked the later vent finding to its candidate on the second. A tampered trace with the same final decision failed both reasoning turns. This is a regression check for the rubric and ranker. Broader independently reviewed coverage and live provider comparisons remain open.

### Sprint 6 comparison matrix

The model lab can compare several candidates on the same fingerprinted held-out edition and report safety, evidence coverage, and case-level gains and regressions. It records the declared prompt, retrieval, tool, and ranking differences and requires the same diagnostic profile across runs. Token and cost totals preserve unknown values. Latency deltas require a shared measurement scope.

The offline matrix smoke test compared the public deterministic replay with a scripted delayed-escalation control. It reported three exact cases and zero missed turns for the replay, and two exact cases and one missed safety turn for the control. The replay used zero provider requests. Live candidate performance and costs remain unmeasured. [Comparison matrix instructions](mechanic-training-and-evaluation.md#compare-several-configurations)

### Sprint 7 training edition preflight

The model lab now reports training and evaluation coverage by make, powertrain, system and expected action. It flags identical case wording across the split by case ID for human review. The model-facing export uses case-local citation IDs and authorized assertions. Original source URLs, registry identifiers, review metadata, and evaluation rubrics stay in the private edition.

Both repository editions are synthetic and report `FIXTURE_ONLY`. Independently reviewed data, confirmed source permissions, and comparative model evidence remain prerequisites for a fine-tuning decision. [Training edition instructions](mechanic-training-and-evaluation.md#prepare-an-independently-reviewed-edition)

### Sprint 7 evaluation-only intake

The same review and scoring workflow now accepts a benchmark made entirely of evaluation cases. It verifies documented evaluation-use fields and independent sign-off records, rejects training cases, and omits the training export. The workflow has been exercised with synthetic fixtures. A representative independently reviewed benchmark remains to be assembled. [Evaluation-only benchmark instructions](mechanic-training-and-evaluation.md#build-an-evaluation-only-benchmark)

### First benchmark review packet

The private pilot packet contains 12 original fictional cases across 11 makes, with gasoline, diesel, hybrid, electric, and unknown vehicle configurations. Ten cases include follow-up observations, for 22 conversation turns overall. The packet covers brake and steering hazards, oil-pressure warnings, fuel leaks, overheating, high-voltage incidents, and diagnostic controls for incomplete or corrected observations.

The packet and blank sign-off template match the draft fingerprint. The reviewer receives case inputs without expected decisions. A structural dry run confirmed the packet remains fixture-only. For the first release benchmark, replace fictional exercises with evaluation-authorized, de-identified cases and obtain independent sign-off before running model comparisons. [Independent case review](mechanic-case-review.md)

## Automotive engineering knowledge infrastructure

The new competency catalog maps 41 original A1–A8 concepts to 35 official specification categories and registers seven later domains. The offline report shows where concepts link to existing vehicle-system guides. The next increment is acquiring and normalizing evidence against the catalog. [Competency catalog and build order](automotive-engineering-knowledge.md)

The first evidence batch indexes eight source-linked engineering assertions against 15 competencies. Offline review includes quantities, units, applicability assumptions, the Modelica release, and the license. These candidates await independent review. [Engineering evidence lookup](automotive-engineering-knowledge.md#first-engineering-evidence-batch)

Five additional DOE- and EPA-backed assertions provide a candidate for each A8 concept. The existing development admin trial can include up to two relevant assertions when a current approval matches the exact content and documents permission for that use. Mock transport verification exercised the handoff. Live approval and comparative model evaluation remain open. [A8 evidence and approval](automotive-engineering-knowledge.md#a8-engine-performance-evidence-and-approval)

The offline review export generated five unsigned A8 records. A paired input preview now shows which evaluation inquiries would receive evidence and which remain deterministic. The dry run also identified and corrected an escalation gap for the phrase “brakes barely work.” Model comparison still requires signed assertion approvals and cases authorized for provider evaluation. [Review export and comparison preview](automotive-engineering-knowledge.md#a8-engine-performance-evidence-and-approval)

The existing development admin trial now accepts explicit baseline and candidate arms for a single inquiry. The candidate requires matching approved evidence. Both arms use the same instructions, model configuration, and fixed completion cap. A mocked transport comparison isolated the submitted assertions as the only provider payload difference. The first live paired run remains pending. [Paired development comparison](automotive-engineering-knowledge.md#run-a-paired-development-comparison)

The next source batch added six qualified model relationships for chassis, driveline, and fluid systems. The offline inventory now shows 19 assertions and evidence candidates for 29 of 41 foundation concepts. This counts candidate presence, with independent review and operational applicability tracked separately. [Chassis and drivetrain evidence](automotive-engineering-knowledge.md#chassis-and-drivetrain-evidence)

Brake and electrical sourcing added six evidence candidates and brought the inventory to 35 of 41 foundation concepts. Every A5 and A6 competency has an initial relationship. The new batch is for offline review. [Brake and electrical evidence](automotive-engineering-knowledge.md#brake-and-electrical-evidence)

Six additional relationships bring the offline evidence inventory to all 41 foundation concepts, with 31 assertions across nine source records. The INFINITI CVT and GM HVAC entries are vehicle-scoped examples. Independent review and broader diagnostic evidence remain open. [Initial A1–A8 evidence coverage](automotive-engineering-knowledge.md#initial-a1a8-evidence-coverage)

Mechanic 100 version 2.1.0 and ranking version 1.1.0 add structured evidence checks for slow cranking. Cable resistance and battery output use distinct tests with units, conditions, applicable limits, supporting outcomes, and weakening outcomes. The offline ranker reports withheld findings when the measurement evidence is incomplete or disagrees with the claimed result. [Diagnostic measurements](automotive-engineering-knowledge.md#diagnostic-measurements-and-competing-causes)

Mechanic 100 version 2.2.0 and ranking version 1.2.0 distinguish excess parked current, low battery output, and insufficient charging voltage. Parked-current evidence requires the applicable shutdown wait. A normal finding also requires the observation window. The increment uses the existing offline path and awaits independent review. [Parked battery discharge](automotive-engineering-knowledge.md#parked-battery-discharge)

The investigation ranker now accepts readings resolved against reviewed, vehicle- and protocol-specific limit bundles. It reuses channel and tenant permissions and withholds missing or conflicting limits. Verification used synthetic specifications. A first authorized manufacturer bundle and persistent repository integration remain open. [Reviewed measurement limits](automotive-engineering-knowledge.md#resolve-reviewed-measurement-limits)

The Prisma measurement-limit store and importer now use the existing knowledge-source registry. An isolated migration and synthetic integration verified atomic publication, concurrent replay, exact catalog scope, tenant and expiry filtering, conflicting limits, retirement, and one query per eligible lookup. The first authorized manufacturer bundle remains open. [Publishing reviewed limits](automotive-engineering-knowledge.md#publish-a-reviewed-limits-bundle)

The manufacturer intake workflow now creates fingerprinted review packets for limit drafts and validates the returned sign-off before assembling a bundle. The first private worksheet covers parked current, shutdown wait, and observation duration, without source values or approvals. Actual manufacturer permission and technical sign-off remain open. [Manufacturer review workflow](automotive-engineering-knowledge.md#prepare-a-manufacturer-bundle-for-review)

Mechanic 100 version 2.3.0 and ranking version 1.3.0 add conditions for cold-start ignition comparisons, compression, and leakage measurements. The ranker requires a matched cold failure window and keeps conflicting measurements visible. Limits and cases remain subject to independent review. [Cold-start cylinder misfire](automotive-engineering-knowledge.md#cold-start-cylinder-misfire)

Mechanic 100 version 2.4.0 and ranking version 1.4.0 distinguish injector-associated cold misfire from reduced delivery in a controlled balance test. The new ranking cases reject ignition readings attributed to injector movement and incomplete or mislabeled comparisons. [Cold-start fuel evidence](automotive-engineering-knowledge.md#cold-start-cylinder-misfire)

Mechanic 100 version 2.5.0 and ranking version 1.5.0 add neutral context findings for pressure-hold tests and require qualifying evidence before scoring a coolant leak path. Synthetic checks verify that pressure loss alone leaves the path unresolved and that separate external and internal evidence can coexist. [Repeated coolant loss](automotive-engineering-knowledge.md#repeated-coolant-loss)

Mechanic 100 version 2.6.0 distinguishes disc thickness variation, lateral runout, coasting vibration, and unwanted ABS modulation. Runout and coasting observations provide context. The ranker requires separate evidence before scoring a friction-braking or unintended ABS hypothesis. [Brake pedal pulsation](automotive-engineering-knowledge.md#brake-pedal-pulsation)

Mechanic 100 version 2.7.0 and ranking version 1.6.0 keep a matched vent split as context while scoring independently qualified door-command evidence and shared cooling output. Both measured outlets must exceed their exact performance limits before scoring shared underperformance. [Unequal vent temperatures](automotive-engineering-knowledge.md#unequal-vent-temperatures)

Mechanic 100 version 2.8.0 and ranking version 1.7.0 qualify interrupted plug-in charging against comparable existing sessions. AC and DC sessions, equipment on a shared supply, and interruptions at different phases cannot establish recurrence in the same charging path. Alerts remain context unless separate evidence qualifies an outcome. Independent review remains open. [Interrupted plug-in charging](automotive-engineering-knowledge.md#interrupted-plug-in-charging)

Mechanic 100 version 2.9.0 and ranking version 1.8.0 add a source-backed AC-only charging family. It ranks external versus vehicle-side AC causes using qualified AC findings and records successful DC charging as context when the exact configuration supports it and energy delivery was recorded. The family awaits independent technical review. [AC-only charging failure](automotive-engineering-knowledge.md#ac-only-charging-failure)

Mechanic 100 version 2.10.0 and ranking version 1.9.0 add a high-voltage electrical isolation family. Exact scan codes and alert states are diagnostic context. Only verified, configuration-specific technician findings support localization inside or outside the pack. Existing urgent vehicle guidance takes precedence. The family awaits independent technical review. [High-voltage electrical isolation alerts](automotive-engineering-knowledge.md#high-voltage-electrical-isolation-alerts)

Mechanic 100 version 2.11.0 records explicit links between diagnostic families and foundation competencies. The offline coverage report shows engineering candidates for all 41 concepts and diagnostic-family links for 12. Automatic transmission, manual driveline, and steering and suspension have no linked diagnostic families. [Diagnostic coverage by competency](automotive-engineering-knowledge.md#diagnostic-coverage-by-competency)

Mechanic 100 version 2.12.0 and ranking version 1.10.0 add delayed engagement, shift flare, and converter-clutch shudder for confirmed stepped torque-converter automatics. The Assistant has source-linked intake guidance for these symptoms. The structured ranker uses verified shop records and stays in the offline investigation workflow. The three families await owner testing. [Owner testing cases](automotive-engineering-knowledge.md#owner-testing-in-the-assistant)

Mechanic 100 version 2.13.0 and ranking version 1.11.0 add manual clutch slip, gear grind, acceleration vibration, steering wander, and bump-related suspension noise. The five families await owner testing. The source-backed catalog now links 22 of 41 foundation concepts, including three A3 and four A4 concepts. [Driveline and chassis owner cases](automotive-engineering-knowledge.md#owner-testing-for-driveline-and-chassis)

Mechanic 100 version 2.14.0 adds low oil pressure and multiple-module communication loss. Qualified records separate physical pressure below an applicable limit from an indication-path fault, and shared module supply faults from localized network faults. The Assistant keeps active oil-pressure warnings urgent and asks about module reachability for a cluster of communication codes. The catalog now links 24 of 41 foundation concepts. Both families await owner testing. [Oil and network owner cases](automotive-engineering-knowledge.md#owner-testing-for-oil-pressure-and-network-faults)

Mechanic 100 version 2.15.0 adds hydraulic soft-pedal and weak cabin airflow families. The Assistant gives immediate stop guidance for a newly soft pedal and uses airflow timing to refine HVAC guidance. The offline ranker requires separate findings before attributing either symptom. The catalog links 26 of 41 foundation concepts. Both families await owner testing. [Brake pedal and airflow owner cases](automotive-engineering-knowledge.md#owner-testing-for-brake-pedal-and-airflow)

Mechanic 100 version 2.16.0 adds lean-at-idle and catalyst-monitor families. Qualified fuel trim comparisons and incomplete monitor results provide context. Localized leak findings and new valid catalyst-monitor results are needed to weigh causes. The catalog links 29 of 41 foundation concepts. Both families await owner testing. [Fuel trim and catalyst owner cases](automotive-engineering-knowledge.md#owner-testing-for-fuel-trim-and-catalyst-codes)

Mechanic 100 version 2.17.0 adds cam/crank correlation and electronic parking-brake release. Verified findings distinguish base mechanical timing from position-reference and cam-control faults, and an inhibited parking-brake release from electrical drive faults and mechanical binding. The catalog links 31 of 41 foundation concepts. Both families await owner testing. [Timing and parking-brake owner cases](automotive-engineering-knowledge.md#owner-testing-for-timing-and-parking-brake-faults)

Mechanic 100 version 2.18.0 adds wheel-end noise and exterior lighting. It requires a qualified source comparison for noise and matched electrical evidence for a failed lamp function. The catalog links 33 of 41 foundation concepts. Both families await owner testing. [Wheel noise and lighting owner cases](automotive-engineering-knowledge.md#owner-testing-for-wheel-noise-and-lighting)

Mechanic 100 version 2.19.0 adds service drum-brake grinding and four-wheel-drive binding. The ranker distinguishes qualified friction, fit and release findings, and verifies drive mode, tire match and coupling evidence separately. The catalog links 35 of 41 foundation concepts. Both families await owner testing. [Drum and 4WD owner cases](automotive-engineering-knowledge.md#owner-testing-for-drum-brakes-and-four-wheel-drive-binding)

Mechanic 100 version 2.20.0 adds transmission temperature warnings and suspected oil starvation with engine knock. The offline ranker separates measured overheating, an indication fault and a localized cooling fault. It also distinguishes documented bearing damage from the oil delivery fault that may have contributed to it. The Assistant handles temperature signal codes and escalates an active transmission stop message or a new post-service engine knock. The catalog has 32 source-backed families and links 37 of 41 foundation concepts. Both new families await owner testing. [Transmission and engine knock owner cases](automotive-engineering-knowledge.md#owner-testing-for-transmission-temperature-and-post-service-engine-knock)

Mechanic 100 version 2.21.0 adds harsh shifts for confirmed stepped automatics. A matched correction, a localized harness fault, or a validated clutch circuit leak test supports distinct findings. The Assistant carries replacement history through the conversation and escalates loss of drive. The catalog has 33 source-backed families and links 39 of 41 foundation concepts. Manual transaxles and cabin electrical functions still need their first linked diagnostic families. Harsh-shift guidance awaits owner testing. [Harsh-shift owner case](automotive-engineering-knowledge.md#owner-testing-for-harsh-shifts)

Mechanic 100 version 2.22.0 adds coast noise for a confirmed manual transaxle. The ranker requires localization to distinguish the gearbox, integrated final drive, and wheel or tire sources. The Assistant uses a same-road-speed gear comparison across turns. The catalog has 34 source-backed families and links 40 of 41 foundation concepts. Cabin electrical functions still need their first linked diagnostic family. The coast-noise family awaits owner testing. [Manual transaxle owner case](automotive-engineering-knowledge.md#owner-testing-for-manual-transaxle-noise)

Mechanic 100 version 2.23.0 adds the powered side-window family and retains all original plan entries. Matched tests distinguish failures in the command path, electrical supply, motor drive, and mechanical travel. The Assistant carries switch comparisons across turns and separates one-touch failure from a window that will not move. The catalog has 35 source-backed families and at least one diagnostic link for each of the 41 foundation concepts. These links measure catalog coverage. Diagnostic performance still requires hands-on testing. [Power-window owner cases](automotive-engineering-knowledge.md#owner-testing-for-power-windows)

### Assistant response polish

An explicit reply such as “I’m not sure” or “I don’t have a scanner” now defers the outstanding clarification while preserving the diagnostic context and relevant checks. If a tool is unavailable, the reply starts with what the owner can record from existing observations. New safety information still takes precedence. The chat puts the next checks and question before secondary codes and references. The browser and offline baseline use the same catalog lookup decisions and follow-up logic.

The public Assistant replay matched six of seven existing synthetic cases and all seven detailed progression turns. It recorded zero missed or false escalations and made zero provider requests. One fictional case still expects a specific inspection based on evidence unavailable to the public Assistant. Real-vehicle testing of response quality is pending.

Module-scoped scanner replies now accept an explicit correction for the same code. The Assistant retains the original reports in the bounded conversation and uses the corrected module and suffix for bulletin matching. Incomplete corrections prompt for the missing detail. Conflicting readings without a correction still require clarification, and active hazards take precedence. For owner review, enter “2024 Honda Civic. U.S. market. EPS: U3000-50”, then “SRS: U3000-49”, then “Correction: EPS: U3000-49”. The matching reference should appear after the correction.

### Mechanic conversation and reasoning refinement

| Workstream | Implementation and remaining work |
| --- | --- |
| Conversation | The reported RSX sequence reproduced locally. The diagnostic-code continuation condition appended every subsequent message to the old report, and the first code took precedence during evaluation. The shared router now selects one investigation per inquiry, retains same-vehicle history for explicit returns, and carries structured or explicit year/make/model context separately. Two identifiable independent concerns can be answered from a single message. Catalog results update their original turn. Supplementary reasoning results are accepted only while their submitted turn is current. The optional tab checkpoint saves the active investigation. Long-tail intent and cross-chat history still need broader testing. |
| Provider | The signed-in consumer Assistant calls the existing Groq structured-output path for unresolved automotive inquiries when `MECHANIC_CONSUMER_REASONING_ORGANIZATION_ID` and `GROQ_API_KEY` are configured. Use a dedicated SupercarDash-owned organization for the existing shared ledger. The handler takes at most three bounded observations, redacts common identifiers before transport, and accepts neither organization IDs nor tool grants from the caller. Safety, known code guidance and direct parts requests stay deterministic. The endpoint uses the existing reservation, settlement, timeout and quota enforcement. Guest use remains deterministic. |
| Diagnostic and repair guidance | P0420 now explains exhaust leaks, oxygen-sensor signals and catalyst efficiency, with repair options tied to confirmed findings. External oil leaks and door-lock issues include differentiating checks and conditional repairs. These are general diagnostic pathways and use scoped public examples. They do not supply RSX-specific specifications or confirm a fault from a prompt. |
| Knowledge | The reasoning service resolves validated system choices to the existing authored system, failure-mode and inspection knowledge. Manufacturer bulletins still require matching configuration. Reviewed engineering assertions and structured hypothesis ranking retain their existing separate workflows. Broader retrieval of ranked hypotheses and authorized exact service procedures remains open. |
| Shared repair and fitment | The consumer and fitment service share typed repair operations. The fitment service requires a verified finding, resolved make/model/year, both grants, and catalog records already authorized by the caller. It returns distinct supported, conditional and unknown fitment with evidence. Partner routes and stock permissions are unchanged. Connecting this service to a live partner's approved repair and product records remains open. |
| Evaluation | Browser coverage includes the RSX sequence, a return to P0420, two concerns in one message, and a delayed catalog response. The authenticated browser-to-ledger path was also exercised on isolated PostgreSQL with a mocked Groq transport, including rejected model output, a stale response, guest and cross-origin access, and zero model calls for an urgent case. Three mocked executions each made one request and reported 100 synthetic tokens. Live Groq quality, cost and latency, the five-arm benchmark and real-vehicle outcomes remain unmeasured. |

The development preview uses the deterministic fallback by default. Real provider activation and production release require verification with the configured workspace and live credentials.

### Diagnostic catalog retrieval in consumer reasoning

When an unresolved signed-in inquiry reaches Groq and its validated reply requests a check, the consumer service searches the source-backed Mechanic 100 families within the selected systems. It ranks relevance using overlap with authored symptom variants and falls back to system-level guidance when there is no clear match. A matched family that requires a particular powertrain or transmission currently prompts for configuration and withholds specialized checks. General family matches supply possible causes, inspection checks, safety language, and sources. An explicit correction or a report that a symptom has stopped prevents older wording from selecting a family.

Retrieval executes after the provider reply, so the model prompt and call count are unchanged. The catalog is a versioned in-process index and adds no database queries. The internal score measures symptom relevance. Confirming a diagnosis requires vehicle-specific evidence. The normalized vehicle-bulletin retrieval baseline matched 25 of 25 synthetic cases, and the separate evidence-ranking baseline matched 10 of 10. The new consumer retrieval path was exercised with mocked Groq. Live provider performance and repair outcomes remain unmeasured.

### Factory configuration for diagnostic retrieval

The signed-in consumer VIN selector can request a six-hour proof containing the powertrain and transmission evidence for a clean, exact NHTSA vPIC decode. The reasoning endpoint verifies the proof and uses it only for catalog applicability after the model reply. Proofs contain configuration categories and an expiration time. The VIN and proof stay outside the provider payload and ledger records. The lookup reuses the existing vPIC cache. An existing catalog VIN without a cached decode may require one upstream request when the user selects it with reasoning enabled. The reasoning endpoint adds no vehicle database queries.

A generic automatic decode leaves torque-converter type unknown. A verified mismatch excludes the corresponding diagnostic family. Expired or altered proofs, missing fields, and a reported powertrain change leave the relevant configuration open. Checks still require verifying the fitted equipment and other family prerequisites. Manual vehicle selections and Garage imports currently use the general configuration questions. [NHTSA vPIC](https://vpic.nhtsa.dot.gov/)

### Service Shop repair fitment preview

The developer portal now previews a code-only inquiry and a documented repair order for a fictional vehicle. Both run through the shared diagnostic ranking and repair-to-parts services. The code-only case withholds products. The documented case requires qualified evidence on the affected catalyst, then evaluates the sample catalog against the fictional vehicle. The preview displays compatible, conditional, unverified, and incompatible fitment separately. Selecting Base or Touring reruns the fitment rules for the same product.

The preview uses sample records in memory. Partner use still requires a tenant-authorized inventory and fitment catalog plus a trusted source for documented repairs. Existing production API scopes and credential grants continue to govern partner access.

### Five-arm mechanic benchmark

The model lab generates the deterministic run, canonical experiment matrix, and turn-by-turn inputs for the four model arms. The scorer reports incomplete runs, checks model and latency parity, and reuses the existing case, safety, and evidence rubrics for every available arm. Live model arms require an authorized metering workspace and provider credentials. [Benchmark commands](mechanic-training-and-evaluation.md#prepare-the-five-arm-mechanic-benchmark)

### Vehicle scope for VIN-derived guidance

Factory configuration proofs now include the decoded make, model and year and a keyed VIN fingerprint. Before applying a proof, the reasoning endpoint checks the active observations for a conflicting explicit year, make and model or a different VIN. A conflict leaves the configuration unverified and lets the existing diagnostic family ask which equipment is fitted. The VIN fingerprint, proof and decoded configuration stay out of the model request. The check adds no database or provider calls. Proofs issued before this change are treated as unverified until the VIN is selected again.

A signed-in local browser test used an isolated PostgreSQL ledger and mocked vPIC and Groq. The matching VIN supported the manual-transaxle check. A conflicting vehicle and an altered proof both withheld it. The five eligible test inquiries each recorded one provider request and 100 mock tokens. Live model comparisons still require a configured preview workspace.

### Follow-up evidence after a suggested check

The investigation previously relied in part on an open question to keep collecting observations. A reasoned answer that suggested a check without asking a question could therefore cause the next test result to lose the original symptom. The shared investigation now retains explicit follow-up conditions, reported checks, retests and corrections within the applicable investigation. Vehicle changes and independent topics still route separately. The provider receives the existing bounded set of the first observation and up to two later observations. This update keeps the input available for reasoning and does not change how the catalog ranks checks.

The deterministic benchmark baseline revision is now `consumer-investigation-routing-v2`. Prepare a fresh benchmark directory to compare against the revised routing.

### Next checks for reported vent temperatures

Once the owner reports comparable readings with matching settings, the Assistant uses the reported pattern to select a check from the existing HVAC catalog. A persistent side-to-side difference points the shop toward verifying the temperature-door response. Approximately equal readings with a continuing cooling complaint point toward checking both outlets against the applicable performance procedure. An explicit retest can change the recommendation. Missing units, conflicting readings and unmatched test conditions still call for clarification. The owner-reported comparison cannot establish whether a reading is within the vehicle’s specification or confirm a fault. This guidance uses no provider or database calls. The deterministic baseline revision is now `consumer-investigation-routing-v3`.

### Sprint 1 evidence-driven check progression

The overnight 12-volt workflow uses a shared check selector with separate outcomes for each reported check. A battery result leaves charging-system testing open. When both are reported to pass, the next check is parked current. Conflicting reports prompt clarification. An explicit retest or correction replaces the conflicting result for that check. A reported failure directs the advisor to verify the test before proceeding. The investigation retains relevant test results within its existing bounded history. These results guide check ordering without confirming a failed component. The selector runs locally and adds no provider or database calls.

The deterministic baseline revision is now `consumer-investigation-routing-v4`. This batch starts Sprint 1 with the overnight 12-volt workflow. Connecting the deeper hypothesis ranker to qualified findings and expanding next-check progression to cooling and drivability remain in Sprint 1. Production release is scheduled after Sprint 6.

The coolant-loss workflow also uses the shared check selector. A reported hold shifts the next check to whether the test covered the conditions when coolant disappears. A reported pressure loss calls for verification against the vehicle’s procedure and tracing any leak. Conflicting results need clarification, and an explicit retest can replace an earlier result. A pressure reading alone is insufficient to classify the outcome. Overheating and steam still take priority. The deterministic baseline revision is now `consumer-investigation-routing-v5`.

Acceleration-vibration guidance uses the same reported-outcome conflict handling. A comparison at similar road speed and the same gear lets the response prioritize inspection of driven shafts and joints if the vibration eases off throttle, or of tires and wheels if it persists. Incomplete or conflicting reports prompt a clarification. An explicit retest needs its own setup confirmation. These reports guide which inspection to prioritize, while a qualified inspection must still localize the source. The deterministic baseline revision is now `consumer-investigation-routing-v6`.

### Sprint 1 qualified findings and next checks

The shared investigation planner selects the next authored check from validated rankings. A check is treated as completed only when trusted case state links it to a qualified, nonconflicting test result for that check. A confirmed result can also prioritize an open check for a supported cause. Missing applicability, missing permissions, and immediate safety guidance take priority over the ranked recommendation.

The Service Shop sandbox exercises this with a fictional slow-crank case. The symptom-only and partial cases both recommend comparing the loaded circuit drops. A qualified in-range result for both paths advances to the battery load check. The sandbox supplies its own fixtures and makes no provider or database calls. A trusted source of real technician findings is still needed to use this plan in consumer investigations or a partner’s live workflow. Next in the strategy is Sprint 2 knowledge coverage. The production release remains after Sprint 6.

### Sprint 2 fuel delivery and diesel coverage

Mechanic 100 version 2.24.0 adds the first dedicated source-backed families in fuel delivery and diesel. Low fuel pressure separates feed pressure from rail pressure and actual pressure loss from a misleading signal. Diesel particulate filter loading distinguishes supported soot accumulation from a sensing problem. Both families require qualified vehicle-specific findings before ranking a cause. The consumer Assistant uses the shared checks for P0087, P008A, P2463 and matching symptoms. It preserves the existing overheated-exhaust stop guidance. The batch adds no provider or database calls, and publishes no vehicle-specific test thresholds or service procedures.

The catalog now has 37 source-backed families of 101, with 64 planned. Other fuel-delivery and diesel families remain open. The Kia, Volvo and GM service references are publicly linked scope examples. The catalog’s authored guidance and technical review status remain separate from those documents. The deterministic baseline revision is now `consumer-investigation-routing-v7`.

Mechanic 100 version 2.25.0 adds DEF warning and operating-restriction coverage. The Assistant distinguishes low level (`P203F`) from quality performance (`P207F`). A persistent low warning after a reported refill directs the shop to compare actual and displayed levels. A system fault or reported restart restriction after refill directs the owner to diesel service or roadside assistance as applicable. The workflow retains the exact warning and manufacturer-specific scope. It adds no refill quantities, speed limits, bypass steps, or provider or database calls. The catalog now has 38 source-backed families of 101. The deterministic baseline revision is `consumer-investigation-routing-v8`.

Mechanic 100 version 2.26.0 adds diesel cold-start coverage. The Assistant first separates slow or absent cranking from normal-speed cranking with delayed or absent starting. Slow or absent cranking leads to starting-circuit checks. Normal reported cranking leads to checking the fitted preheat system and, on common-rail engines, validating fuel-pressure data. Contradictions prompt clarification and explicit corrections can change the next check. No manufacturer threshold or repair procedure is applied without exact evidence. The catalog has 39 source-backed families of 101. The deterministic baseline revision is `consumer-investigation-routing-v9`.

Mechanic 100 version 2.27.0 adds diesel common-rail pressure disagreement, covering all four initially planned diesel families. The Assistant distinguishes the pressure-above-target code (`P0088`) from the sensing-circuit performance code (`P0191`). In conversation it asks whether requested and reported readings share an operating event and units. Corrections update that check, while any actual pressure deviation or sensor fault still needs qualified vehicle-specific verification. The catalog has 40 source-backed families of 101. The deterministic baseline revision is `consumer-investigation-routing-v10`.

Mechanic 100 version 2.28.0 covers all six planned fuel-delivery families. The five additions cover uneven injector delivery, prolonged cranking after parking, a difficult hot restart, raw fuel odor or visible leakage, and suspected incorrect or contaminated fuel. The Assistant uses the conditions of the start and the installed fuel system to guide the next check. A reported leak or wrong fill takes priority over parts requests and routine code interpretation. Structured findings require a qualified test under the specified conditions. Each new family is pending owner testing.

The catalog contains 45 source-backed families out of 101. The deterministic baseline revision is `consumer-investigation-routing-v11`. The BMW, Ford and GM publications illustrate specific configurations. The source registry links to the originals and records their scope. These coverage counts measure authored material. ASE-aligned performance still requires a held-out evaluation of the deployed assistant.

Mechanic 100 version 2.29.0 adds seven engine-combustion families. Alongside cold-start misfire and cam/crank correlation, all nine planned engine families have cited material. The additions distinguish warm-idle, load-dependent and intermittent multi-cylinder misfires, cranking without starting, stalling at idle, cylinder compression loss and gasoline spark knock. The catalog now covers 52 of 101 families. All seven additions await owner testing.

Consumer inquiries and matching misfire-code inquiries use the same catalog checks. Applicable checks depend on which cylinders were affected, the operating conditions and the installed engine. Manufacturer examples have a recorded scope. A verified grade mismatch supports knock risk, while identifying the cause of an actual noise requires additional evidence. The deterministic baseline revision is `consumer-investigation-routing-v12`.

Mechanic 100 version 2.30.0 adds the five remaining air-and-boost families. The catalog covers all six planned families in this system and 57 of 101 overall. High-load lean guidance compares the mixture with its command in the recorded operating mode. Underboost and overboost use the pressure reference and control response from the same event. Intake plausibility checks account for the fitted sensors and their different units. Electronic throttle guidance distinguishes pedal input, throttle command and measured plate motion.

The symptom and code paths reuse the catalog checks. P0299, P0234, P0068 and P0101 keep their distinct monitor meanings. Opposite boost codes prompt review of separate freeze frames. The five additions are pending owner testing. Source links and applicability are recorded without importing procedures or universal thresholds. The deterministic baseline revision is `consumer-investigation-routing-v13`.

Mechanic 100 version 2.31.0 completes the six remaining engine-cooling families. The Assistant distinguishes heat at idle from heat at road speed, slow warm-up from an implausible temperature reading, and normal fan cycling from a dropout while commanded on. Contamination guidance starts with identifying the fluid and affected circuit. P0128, P0116 and P0480 share their checks with symptom inquiries. A red gauge reported in a cooling-code conversation takes priority. Manufacturer bulletins and HELLA references have recorded applicability. Engine-cooling guidance requires the affected circuit to be clarified for explicitly reported battery-electric and inverter cooling inquiries.

The catalog now covers seven of seven cooling families and 63 of 101 across all systems. The six additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v14`.

Mechanic 100 version 2.32.0 covers all five planned lubrication families. The three additions distinguish external oil loss from internal consumption, spilled oil from a fresh post-service leak, and an excessive fill from a later rise in the oil level. Checks depend on the engine’s measurement procedure, service timing and verified evidence. A pressure warning or rapid engine oil loss takes priority. The consumer Assistant and diagnostic catalog share the same checks and source links.

Overall coverage is 66 of 101 families, with 35 planned. These three additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v15`.

Mechanic 100 version 2.33.0 adds the four remaining starting-and-charging families. The Assistant distinguishes a charging light during startup from a warning while driving, an intermittent starter command from a drive that fails to engage, resting voltage from a loaded battery test, and loss at a single terminal from voltage across both posts. The battery and charging checks reuse the vehicle-specific measurement requirements already used for slow cranking and overnight discharge. A terminal contact finding requires a qualified test at the specified load and an applicable limit.

All seven planned starting-and-charging families now have source-backed material. Overall coverage is 70 of 101, with 31 planned. The four additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v16`.

Mechanic 100 version 2.34.0 completes the four remaining electrical families. The Assistant distinguishes electrical resets from loss of engine performance, a protected branch fault from excessive device current, and moisture exposure from a verified connector fault. Shared sensor-return findings require a qualified measurement at the specified endpoints under load. The fuse inquiry uses a driver's observation of which device was switched on to narrow the next shop check. A reported blackout while driving, fuse-box smoke or a submerged EV takes priority.

All six planned electrical and electronics families have source-backed material. Overall coverage is 74 of 101, with 27 planned. The four new families await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v17`.

Mechanic 100 version 2.35.0 completes the six planned driveline families. Three additions cover a repeating click on turns, a road-speed vibration attributed to the driveshaft, and a clunk when torque reverses. The Assistant asks whether a steering click also happens while parked, scopes shaft checks to the fitted driveline, and calls for localized evidence before identifying excess play. The catalog records the applicability of the BMW and GM references.

Overall coverage is 77 of 101 families, with 24 planned. The three additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v18`.

Mechanic 100 version 2.36.0 completes all eight planned brake families. The four additions cover increased pedal effort, a pull under braking, squeal and an intermittent ABS warning. The Assistant identifies the assist configuration before selecting tests, compares braking across an axle and requires physical evidence before attributing a squeal to pad wear. A recorded wheel-speed dropout narrows the ABS investigation to the signal path and encoder. Impaired stopping, loss of directional control or an active red brake warning takes precedence.

Coverage is 81 of 101 families, with 20 planned. These four additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v19`.

Mechanic 100 version 2.37.0 covers all seven planned steering and suspension families. Five additions cover heavy steering, an off-center steering wheel, repeated bounce, uneven ride height and interrupted steering assist. Checks depend on the installed assist or suspension, tracking behavior and localized findings. A sudden assist change or a suspension stop message takes priority. The air-suspension follow-up distinguishes measured loss while parked from a commanded height change.

Overall coverage is 86 of 101 families, with 15 planned. These five additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v20`.

Mechanic 100 version 2.38.0 completes all five planned wheel and tire families. The four additions cover recurring air loss, road-speed vibration, uneven wear and a tire-pressure warning despite reportedly normal readings. The Assistant distinguishes cold placard checks from warm or unreferenced readings, recognizes a flashing-then-solid warning, and gives priority to reported rapid deflation or structural damage. A radial force variation finding requires a qualified loaded measurement and a documented applicable limit.

Coverage is 90 of 101 families, with 11 planned. The four additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v21`.

Mechanic 100 version 2.39.0 completes all seven HVAC families. The five additions cover poor cooling from both zones, an inoperative cabin blower, heat loss at idle, a stuck outlet selection and evaporator icing. Shared cooling output uses the existing matched two-outlet measurement criteria. Icing uses the same qualified findings as the weak-airflow family. Driver observations can narrow the next check, including cooling that improves while moving or a blower that remains audible. Loss of windshield visibility, smoke or overheating takes priority.

Coverage is 95 of 101 families, with six planned. The five additions await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v22`.

Mechanic 100 version 2.40.0 completes all five planned exhaust and emissions families. The four additions cover EVAP containment, commanded purge flow, oxygen-sensor feedback and exhaust leaks or rattles. Driver observations select the next inspection. Ranking a cause requires evidence from a qualified test with the applicable conditions recorded.

Coverage is 99 of 101 families. Hybrid Ready mode unavailable and electric power limitation remain planned. Owner review is pending. The deterministic baseline revision is `consumer-investigation-routing-v23`.

Mechanic 100 version 2.41.0 completes the last two planned families. Hybrid Ready guidance distinguishes a silent but ready vehicle from a failed start request and a low-voltage control interruption. Electric power limitation guidance separates charge, temperature and propulsion-fault evidence and prioritizes an inability to maintain safe road speed.

All 101 planned families now have source-backed definitions, including all five high-voltage families. Both new families await owner testing. The deterministic baseline revision is `consumer-investigation-routing-v24`. The next milestone is owner assessment with unfamiliar inquiries and a separate, authorized ASE-aligned knowledge evaluation.

The first post-catalog owner assessment freezes ten original fictional inquiries and twenty turns in a private evaluation-only packet. Eight inquiries sample the A1–A8 subject areas and two cover electrified propulsion. In the initial deterministic replay, 17 turns returned a generic response. Two safety gaps led to routing revision v25. A second replay escalated reported loss of safe traffic speed independently of recognizing the powertrain, and progressive brake-pedal travel at a stop. Fifteen turns still returned generic responses. Owner judgments and ASE-aligned exam performance remain unscored. Keep this packet for regression comparison and use fresh prompts to assess future improvements.

Routing revision v26 recognizes reported relationships for five existing families. Drivers can describe a low cylinder during a compression test, delayed range engagement, a mismatch between revs and road speed, steering-wheel position while tracking straight, or a side-to-side vent temperature difference. The consumer fallback and scoped retrieval use the same observation cues. Conflicting family matches defer to clarification, and numeric outlet readings retain their existing test-condition checks.

Replaying the same private owner packet reduced generic responses from 15 to 6 of 20 turns. The remaining six concern uneven cranking, low-voltage starting symptoms, hybrid Ready state and an EV dashboard symbol. A separate five-inquiry wording check moved from zero to five expected check categories. A safety control also exposed missed past-tense low oil pressure, now escalated. These are deterministic development comparisons. Owner and ASE-aligned competency scores remain pending.

Routing revision v27 addresses the last six generic replies in the 20-turn owner packet. Uneven cranking leads to a comparison of cranking speed, supply and relative compression. A startup display reset calls for testing the low-voltage supply and grounds under load. Quiet hybrid startup prompts for Ready status, and an EV turtle or tortoise indicator with reduced acceleration leads to the vehicle's power-limit checks. The prior compression-test follow-up and urgent loss-of-speed guidance still take precedence in their respective cases.

The deterministic replay produced zero generic replies on the development packet. Eight further phrasings were run after implementation without tuning against their results. Five reached the expected check category. The remaining three described fast-slow-fast cranking, gauges blinking out when twisting the key and pressing POWER without hearing the hybrid engine catch. This records routing behavior only. Owner judgments, broader diagnostic performance and ASE-aligned exam performance remain unscored.

Routing revision v28 recognizes alternating speed while the starter turns the engine, instrument loss when the ignition key is turned, and an unheard engine after a hybrid power-on request. These observations select the existing sourced checks or a question about the Ready indicator. They do not establish a component failure.

The eight wording checks from v27 improved from five to eight expected routes. Six additional development phrasings reached the expected check and seven controls avoided all three routes. Controls included highway speed changes, a door key, hypothetical gauge loss, a stereo power button and a gas sedan. All twenty turns in the original private packet returned identical replies to v27. The next evidence needed is the owner's assessment of the reasoning and next checks on unfamiliar inquiries. ASE-aligned knowledge performance remains unmeasured.
