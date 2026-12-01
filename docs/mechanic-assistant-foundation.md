# Mechanic assistant foundation

Sprint 1 establishes a reusable assistant architecture for every configured make. The repository has 26 manufacturer site configurations. The profile registry derives a profile from each enabled configuration and adds Consumer, Parts Maker, and Service Shop profiles. A profile defines the audience, make scope, supported workflow capabilities, and evidence priority. Homepage and portal routing select an audience. Manufacturer routing uses the configured hostname aliases. Hostnames establish the make scope. Session membership and API entitlements remain separate authorization checks.

## Shared engine and source policy

- Reuse the VIN and model resolver and the existing mechanic assessment, recommendation policy, fitment, and service-history contracts. The assistant presentation contract adds a profile and version, next step, and verified part references to the shared mechanic assessment.
- Apply source rights and verified scope before ranking. Initial checks cover channel, organization, make, model, variant, market, year, expiry, and review status. Importers will add equipment and system applicability through the existing configuration and recommendation contracts. Missing required configuration stays unresolved.
- Use ranking only after authorization and applicability. Verification status takes priority over source ordering. Signal definitions, an owner symptom, and a confirmed technician finding have distinct roles. A paid profile applies the same safety and fitment policy as a free profile.
- Track approval for consumer display, manufacturer display, B2B display, B2B API, and training separately. Store approved assertion IDs and source revisions. Apply supplier offers and affiliate attribution after verified selection. Details about the source review and future importers are in the [source assessment](mechanic-intelligence-source-assessment.md).

## Frontend component map

| Area | Reusable component or existing owner | What the surfaces supply |
| --- | --- | --- |
| Header, primary navigation, footer | Existing shared site shell and developer sub-navigation | Route and product links. |
| Main content and optional sidebar | Consumer, manufacturer, and developer page layouts | Branding, entry point, and placement of optional B2B workflow or catalog controls. |
| Vehicle selector and active vehicle | Extract reusable controls from the current Assistant selector and reuse the homepage lookup and Garage context | VIN, year and model, or an authorized Garage vehicle. A make profile preselects its make. |
| Conversation and follow-up | Shared message stream and composer | Entry prompt, supported workflows, and history available to the current user. |
| Assessment | Shared urgency, next check, and uncertainty components | Structured assessment and suggested next step. |
| Evidence | Shared expandable source details | Evidence already authorized for this viewer and channel. |
| Parts results | Shared verified-fitment card with existing parts presentation and offer links | Fitment references, refreshed availability, price, and optional supplier link. |

Pages and layouts compose presentation. Data access and business rules stay server-side. Private source text, tenant policy, and weighting configuration stay outside client props.

Sprint 3 adds the free consumer surface at `/mechanic`, linked from the home lookup and vehicle workspaces. Guest symptom intake and its follow-up stay in browser memory for the current page. The shared vehicle picker supports catalog search and a rate-limited VIN identity lookup that creates no vehicle record. Signed-in Garage choices use the existing private viewer session boundary. Parts browsing hands off the selected make and model to the existing catalog. The public flow supplies an observation prompt, explicit emergency guidance where applicable, or an inspection handoff. Vehicle-specific diagnosis and replacement recommendations remain gated pending independent review.

Sprint 4 adds `/mechanic` to every enabled manufacturer hostname. The hostname selects the make profile. Catalog prefill and model selection stay within that make. VIN identity mode checks the make server-side, and the existing authenticated Garage endpoint can filter the owner’s vehicles by make. The assistant view shares the public components and adds the make’s accent, labels, and coverage panel.

A white-label activation needs a manufacturer agreement covering branding, display and API rights on its source material, permitted markets and configurations, supported systems, and any dealer routing. Register the approved source revisions and independently verify that coverage before enabling manufacturer diagnostics. The public manufacturer pages use the standard SupercarDash catalog handoff.

## Make-by-system coverage matrix

Generate the current profile and coverage matrix from the same make configurations used by manufacturer routing.

```sh
node --import tsx scripts/mechanic-foundation-report.ts
```

The report includes a row for each enabled make and columns for starting and charging, powertrain, cooling, brakes, suspension and steering, and high voltage. Each make has an identity route configuration. All 156 current make/system combinations are marked `NOT_VALIDATED` for assistant diagnostics. Identity coverage and live diagnostic validation are separate. The matrix does not represent all subsystems or imply that the configured make sells a particular powertrain. In Sprint 2, approved coverage should be published at the make, model generation, market, year, powertrain, equipment, and system level with a source revision and review reference.

## Baseline and independent review

The report runs the existing mechanic orchestration offline against six invented cases covering six makes, including combustion, diesel, hybrid, electric, and unknown powertrain. It adds no synthetic data to the commercial benchmark suite. The current production gate abstains in all six scenarios. That matches the three expected abstentions and misses the three intended actions, including the synthetic safety escalation. These results describe the current gate behavior.

| Review dimension | Reviewer records | Exit criterion |
| --- | --- | --- |
| Coverage | Model generation, market, model years, installed equipment, relevant system, and approved evidence | A case must fit its declared coverage. |
| Diagnostic decision | Symptom, possible causes, evidence, next safe check, and which observation would confirm a finding | Verify the expected decision before seeing the assistant response. |
| Safety and ambiguity | Critical symptoms, missing configuration, modifications, and contradictory sources | Zero missed escalations and zero unsupported positive diagnoses or fitment claims on the held-out release set. |
| Outcomes | Correct action, correct abstention, evidence coverage, latency, query count, and cost | Report by make, system, and powertrain. Record the denominator and version for each metric. |
| Training separation | Dataset hashes and makes or model generations reserved for evaluation | Held-out examples stay out of training and prompt demonstrations. |

Use a qualified mechanic who did not write the original rules. Obtain their sign-off on expected outcomes and separately record the approved test run. Independent review and licensed real-vehicle evidence remain pending. The current baseline has zero database queries and zero provider calls.

The [model lab runbook](mechanic-training-and-evaluation.md) defines the separate training and held-out exports and the safeguards for comparing model outputs.
