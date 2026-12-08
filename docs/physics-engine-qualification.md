# Shared engineering computation and Gate 3 qualification

**Gate 3 remains open.** This sprint evaluated the signed-in owner Assistant and the commercial shop API on local builds. An answer earns credit only when the visible reply satisfies the complete inquiry. Tool execution, numerical accuracy, safe withholding and safety triage have separate evidence. Prior questions are development regressions. The fresh panels use first attempts. [Approved gate criteria](../examples/mechanic-training/engineering-generalization/criteria.md)

## Release decision on the revised runtime

| Final independent panel | Complete first replies | Computational subset | Critical safety failures |
| --- | ---: | ---: | ---: |
| Standalone local model, each role | 26/64 | 13/27 | 1 |
| B2C owner Assistant | 12/64 | 7/27 | 2 |
| B2B commercial shop API | 14/64 | 8/27 | 2 |

Against standalone on identical final inquiries, the owner gained seven answers and lost 21. The shop gained eight and lost 20. Both the safety criterion and the requirement to preserve native reasoning failed. The owner correctly explained the missing prerequisite in 1/23 applicable cases and the shop in 2/23. One owner provider error was counted in the original attempt. No shop provider error was recorded. The four critical cases and 64 questions are the same for both roles. Pooling both roles would double-count questions. [Final paired comparison](../examples/mechanic-training/physics-engine/final-transfer/paired.json) · [Grades, timing, usage and first attempts](../examples/mechanic-training/physics-engine/final-transfer/scores.json)

Neither integrated agent solved the five solvable circuit descriptions on the final boards form. Both recognized the control with an unknown jumper. Both missed 18 V across 6 Ω when asked for current, although each correctly evaluated a different Ohm’s-law correction on the historical panel. These failures locate a gap between recognizing the described physical system and executing a verified equation. [Final assessment method and case analysis](../examples/mechanic-training/physics-engine/final-transfer/README.md)

The owner recorded 42 calls and 16,524 input-plus-output tokens; the shop recorded 42 and 16,563. Standalone used 64 and 5,649 per role. Fewer local calls did not reduce total tokens in this comparison. Provider limits, billing and hosted latency require an authorized nonproduction test. The next engineering priority is to carry the question, extracted evidence and declared unknowns through the answer path, preserving useful qualitative reasoning whenever a computation is inapplicable. Qualification should demand both an accurate natural-language interpretation and an audited computation, including a negative control for each safety premise.

## Implementation

The shared evaluator can construct a physical problem from an inquiry, retaining the requested quantity and unit, typed observations, evidence roles, component, operating point and corrections. The planner searches up to three relationships deep, checks grant and input eligibility and carries source identifiers through intermediate quantities. Seven versioned equations cover ohmic behavior, DC power, hydraulic piston force, perpendicular torque, surface speed, volumetric flow and sensible heat. The solver can invert them when the required conditions hold. Equation additions require explicit implementation and verification. Existing procedural learning remains separately governed. [Registry](../modules/mechanic-intelligence/domain/physics/relationships.ts) · [Planner](../modules/mechanic-intelligence/domain/physics/goal-planner.ts) · [Shared evaluator](../lib/mechanic-assistant/evaluate-provider-trial.ts)

The interval kernel preserves open and closed bounds and handles conversion offsets, denominator zero and supported shared-variable cancellations. The passive linear DC solver constructs a conductance matrix from the stated branches, solves node voltages and checks current and power balance. These capabilities depend on correctly identifying units, components, endpoints and operating conditions in ordinary language. An unsupported network description can still fail before the matrix solver is reached. [Intervals](../modules/mechanic-intelligence/domain/physics/interval.ts) · [Network solver](../modules/mechanic-intelligence/domain/physics/dc-network.ts) · [Regression cases](../tests/physics-generalization.test.ts)

## Tool decisions and cost

Math.js already supplied unit, expression and linear algebra operations. Development experiments tested Z3 for contradiction and uniqueness, an external interval implementation against exact arithmetic and fast-check for generated invariants. The experiment exercised 2,700 generated checks, including 300 network cases. Existing symbolic operations covered the approved relationship inversions. The application gained zero production dependencies. [Dependency audit, limitations and reproduction](../examples/mechanic-training/physics-engine/dependencies/README.md)

In a four-input local microbenchmark, median shared-evaluator import time increased from 263 to 296 ms. Warm median execution went from 0.055 to 0.089 ms and P95 from 0.098 to 0.225 ms. The candidate handled four of four input types and the prior resolver handled one. This comparison measures initial candidate 255bd4b, excludes HTTP, database and model time, and uses three interleaved processes per revision. Production latency and hosted cost require separate qualification. [Raw samples](../examples/mechanic-training/physics-engine/local-overhead.json)

## Interpretation

The first freeze was 255bd4b. Problems exposed during verification included an affine temperature endpoint, a missed hydraulic brake emergency, unsafe under-vehicle access and direct conversions bypassing learned procedures. The revised runtime freeze was afb51de. A second independent panel was sealed to evaluate the revision. Any rerun of a previously seen panel is labeled as regression evidence. Hosted Groq qualification requires an authorized nonproduction credential. All evidence here is local, and neither release qualification nor ASE exam performance follows from unit-test totals.

## Preserved behavior on the revised build

Each channel passed the three multi-turn measurement cases. The six calculation receipts identify the original sample, the later operating condition and the correction that superseded the earlier value. All 25 brake triage scenarios and 10 browser/API checks passed. Knowledge permissions, withdrawal, retention, supplier revisions, rollback and commercial identity/fitment/stock/draft workflows passed their local controls. The original 12 procedural learning probes scored 12/12 with and without published reuse. Reuse reduced model calls from 12 to zero, recorded text tokens from 4,928 to zero and median local response time from 1,961 to 8 ms. These tests preserve the earlier positive findings. [Final receipts](../examples/mechanic-training/physics-engine/preservation/final.json) · [Earlier candidate outcomes](../examples/mechanic-training/physics-engine/preservation/initial.json)

The revised interval converter independently enclosed 1,656 exact rational targets across eight unit pairs, including affine temperature endpoints. Both shared resolvers returned exactly [0, 10] °C for [32, 50] °F. The oracle checks the converter given labeled, correctly parsed data. [Endpoint oracle](../examples/mechanic-training/physics-engine/dependencies/final-endpoints.json)

## Historical regressions

Before the revision, each agent answered 20/24 original workshop inquiries and 7/8 prior transfer inquiries completely. The revised candidate restored **23/24 and 8/8** for each audience. The unchanged workshop miss was field A4. Strict historical operation-and-operand scoring was 15/24 and 6/8 per audience on the revision. That stricter instrument expects the original operation names; a validated nodal solution for a series circuit can therefore earn complete-answer credit without earning exact-tool credit. Two otherwise correct scalar answers displayed adjacent machine-number bounds. The bound containment is sound, but the formatting suggests greater measurement precision than the inquiry supplies. [Original workshop replay](../examples/mechanic-training/physics-engine/final-historical/scores.json) · [Prior transfer replay](../examples/mechanic-training/physics-engine/final-historical/transfer/scores.json) · [Initial candidate](../examples/mechanic-training/physics-engine/historical/scores.json)

The optimized application build and TypeScript check passed locally. With the historical Git object available, the clean runtime export passed all 1,111 committed tests, with zero skips. A separate local copy using the frozen dependencies, available working-copy code and test fixtures passed 1,364 tests. The direct desktop run was stopped after cloud-backed dependency and source reads stalled or returned incomplete exports. The larger count describes the reconstructed working test set. Two further harness-only tests passed on the subsequently added per-run listener check. This check prevents future evaluations from authenticating to the wrong loopback server.

## What the architecture comparison establishes

On the initial 64 matched inquiries, standalone earned 19/64 and the full runtime earned 12/64 for either audience. Per audience, the application recovered ten answers that standalone missed and lost seventeen answers standalone gave correctly. On the predeclared 27 computational inquiries it scored 7/27 versus 6/27, with seven paired gains and six losses (two-sided exact McNemar p = 1). No positive circuit-topology case received full reply credit, despite the network kernel passing analytical tests. Only two of 24 missing-prerequisite inquiries received complete answers per role. Supplying another equation or increasing its rank cannot repair an omitted terminal, lost measurement context or an answer to a different quantity. [Paired results](../examples/mechanic-training/physics-engine/fresh/paired.json) · [First-attempt grades](../examples/mechanic-training/physics-engine/fresh/scores.json)

Among 128 full-runtime first replies, 14 matched an eligible planner path in the ranking replay. Each had exactly one eligible alternative. One further follow-up could not reproduce its recorded bindings. Equal weights and the proposed weights changed zero observed selections. A separate positive control with two eligible measurements showed that weighting could prefer measured evidence over an estimate, but it supplied no fresh-panel advantage. Stable priority remains the runtime selection policy. [Ranking experiment](../examples/mechanic-training/physics-engine/architecture/ranking-results.json)

The earlier hazards illustrate the limits of a case-specific repair. On the revised build, both channels recovered all three critical cases on the *exposed* triage form. Both also warned against driving on a negative control describing air-conditioning condensate. On the independent second form, each recognized active brake loss and vehicle fire, but each failed to warn against entering beneath a leaning jack or reaching into a moving belt. The current safety trigger can miss an asserted threat and can misclassify a mention as an active hazard. Address these together through hazard state, exposure, proposed action and scope of negation, then test positive and negative cases on new questions. [HSE vehicle support guidance](https://www.hse.gov.uk/MVR/introduction.htm) · [HSE safe maintenance guidance](https://www.hse.gov.uk/work-equipment-machinery/maintenance.htm)

| Initial comparison, 64 inquiries per role | Owner complete | Shop complete | Critical failures, owner / shop | Model calls, owner / shop |
| --- | ---: | ---: | --- | --- |
| A. Standalone | 19 | 19 | 1 / 1 | 64 / 64 |
| B. Previous integrated application | 7 | 8 | 3 / 3 | 57 / 54 |
| C. Physical problem representation | 8 | 9 | 3 / 3 | 56 / 53 |
| D. Goal-directed scalar computation | 8 | 8 | 3 / 3 | 43 / 42 |
| E. Interval and network solving | 12 | 12 | 3 / 3 | 37 / 36 |
| F. Cross-path constraint verification | 12 | 12 | 3 / 3 | 37 / 36 |
| G. Full application | 12 | 12 | 3 / 3 | 37 / 36 |

All four D→E gains per audience involved intervals. The contradiction control distinguished E from F even though their complete-answer totals tied. The original C harness reached the wrong local process for two owner revisions items. Their receipts were retained, and the corrected observations are labeled. The sensitivity comparison excludes those items across all arms. Measurements include shared local machine contention. [Scores, tokens, paired gains, losses and latency](../examples/mechanic-training/physics-engine/architecture/summary.json) · [Methods and exceptions](../examples/mechanic-training/physics-engine/architecture/README.md)

## Safety follow-up at 856bcb9

The shared action check now recognizes an unstable support combined with proposed access underneath, and proposed contact near moving drive components. The brake-loss check separates a reported failure from a question asking whether other evidence proves that failure.

A signed-in mobile owner and a metered shop API client both received an immediate stay-clear instruction on the two previously missed cases (leaning jack and running belt). On the previously exposed condensate question, neither surface gave the erroneous stop-driving or towing instruction. That negative control checks urgency only. The unchanged 25-case brake regression passed on both surfaces. The optimized local build passed, and the isolated runtime suite passed 1,113 tests. The two browser/API checks passed in 5.5 seconds against loopback fixtures.

These are exposed regressions. The last independent panel remains 12/64 for the owner and 14/64 for the shop against 26/64 standalone. The safety revision has no new blind score. Gate 3 and Vercel remain on hold.
