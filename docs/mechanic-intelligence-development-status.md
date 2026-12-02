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
