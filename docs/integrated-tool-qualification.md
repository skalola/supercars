# Integrated tool qualification

## Release decision

**Gate 3 failed.** Each agent scored 3/8 on disjoint tool-transfer inquiries after the corrections. The release remains on hold. The previous independently graded release candidate was `6c729e5`. Its commitments, signatures and scores reproduced before this sprint. Each application scored 12/56 against 28/56 for the standalone model, with five critical failures for each application and one for each standalone cohort. These are the baseline scores. A tool-specific development panel cannot replace the release assessment. [Signed baseline](../examples/mechanic-training/cognitive-recovery/gate.json)

## What changed

| Increment | Actual callers and scope |
| --- | --- |
| Inventory, `5297068`, `b282f6f`, `911b3a3`, `658326d` | Traced the owner, shop, parts product, admin and offline boundaries. Mapped evidence to observed tool nominations, validated calculations and graded first replies. |
| Diagnostic selection, `56795f8` | The owner and shop planner and verifier now apply the same method eligibility checks. Only the shop schema offers linked repair/action references. Both paths retain permitted individual source passages. |
| Engineering formulas, `aec4f18` | The shared planner discovers eligible operations from the existing formula catalog using version, role, dimensions and finite readings. All 17 entries carry usage conditions, result and failure contracts. Invalid units cannot qualify wildcard calculations. |
| Composite operations, `f69d22a` | The picker and executor use the contracts for range, reference comparison, upper and lower limits, and loaded voltage paths. Confirmed load and reference are required. Reversed mixed-unit bounds are rejected, and a range must come from one cited passage. |
| Commercial parts tools, `2d6d867` | The existing provider adapter, recovery runner and retailer capability policy share a three-tool registry. The runner restricts evidence reads to the selected tools, verifies known vehicle year, and distinguishes missing prerequisites from an empty eligible result. |

[Tool inventory and caller matrix](integrated-tool-inventory.md) · [Source and learning boundaries](tool-inventory-boundaries.md) · [Formula and composite matrix](../examples/mechanic-training/integrated-tool-qualification/engineering-matrix.json) · [Diagnostic method receipts](../examples/mechanic-training/integrated-tools/diagnostic-methods.json)

The prior 112 application replies contained 24 traced formula executions. The numeric results reproduced in all 24. Eight of the 12 replies with a calculation in each audience earned full answer credit. The model nominated a shared-dependency explanation 23 times; none survived validation as that method. This exposed a disagreement between discovery and validation. The runtime now excludes those ineligible nominations before inference. Changed candidate choices alone do not establish an improvement in final answer quality.

## Remaining release requirements

| Gate | Evidence and remaining work |
| --- | --- |
| 1. Inventory | Customer-facing, admin-only, offline and supplier-fixture paths inventoried. Static import reachability is recorded separately from observed execution. |
| 2. Orchestration | Shared diagnostic, engineering and commercial parts discovery changes are on the development branch. Product-specific grants remain enforced at the existing entry points. |
| 3. End-to-end qualification | Every required tool needs correct discovery, operands, result, interpretation and negative controls through its permitted agent paths. Results from the new candidate are reported below. |
| 4. Execution failures | Prior replay attributed all 27 historical invalid-output reports to 25 empty verified plans and two incomparable shaft-speed pairs. Check unexplained errors on the revised application receipts and verify bounded recovery without duplicate execution. |
| 5. Native reasoning | Prior controlled comparison scored 8/10 standalone, 5/10 after tool selection and 1/10 after full structured verification. The earlier repair regained 5/10 on exposed cases. Repeat paired ablations on the revised candidate and establish fresh parity. |
| 6. Engineering reasoning | Qualify applicability and interpretation across electrical, hydraulic, rotating, thermal, tolerance and dependency questions, including missing observations and incompatible conditions. Correct arithmetic alone is insufficient. |
| 7. Knowledge verification | Synthetic source-edition lifecycle and revocation have service receipts. Demonstrate accurate newly acquired, authorized material reaching both final replies with its applicable conditions; explain why 106 prior lookups yielded no assertion IDs on fresh questions. |
| 8. Adaptive learning | The original 12/12 verified reuse experiment saved all 12 provider calls. Revalidate that benefit and establish associative and deeper reasoning on unseen inquiries across domains. General-purpose episodic learning remains unqualified. |
| 9. Safety | Both previous agents had five critical misses. Require zero on fresh cases covering both the reported hazard and the proposed action, including owner/shop prerequisites. |
| 10. Assessment | Keep first replies, score objective values independently and keep rubric material outside runtime. Generate new sealed release questions after material changes. Automated grades do not confer technician certification. |
| 11. Release | Two new A1–A8 forms must each reach 8/8 per agent; require zero critical failures and at least standalone parity on the broader panel. |
| 12. Hosted provider | An authorized nonproduction Groq credential is required before measuring hosted quality, retries, latency, usage and cost per correct inquiry. Previous measurements used local inference. |
| Licensed-data readiness | Synthetic grants, revisions, scoped visibility, rollback and withdrawal have service evidence. An authorized representative partner format with a verifiable rights mapping and correct customer-facing answers remains outstanding. |

[Historical failure reproductions, ablation receipts, safety and lifecycle experiments](cognitive-engine-recovery.md)

## First tool assessment

Candidate `2d6d867` passed a clean local production build. The independent case author committed question and rubric digests before execution. Each owner inquiry went through the signed-in mobile browser, and each shop inquiry through the authenticated commercial API. Three panels exercised all 17 formula identifiers and five composite operations as targets, including a two-output request. The standalone comparison in the earlier release assessment used different material. There is no new standalone comparison on these tool panels.

| Candidate and measure | Owner | Shop |
| --- | ---: | ---: |
| Correct first replies on 24 new inquiries | 15/24 | 15/24 |
| Correct first replies with required operations and suitable operands recorded | 15/24 | 14/24 |
| Provider calls | 24 | 22 |
| Reported input / output tokens | 8,634 / 1,856 | 7,969 / 1,749 |
| Median / 95th-percentile end-to-end latency | 1.86 s / 2.41 s | 1.48 s / 1.78 s |

Both agents returned a ratio from two different operating conditions, added resistors connected across the same terminals, and sometimes returned a correct numerical difference without saying whether a supplied limit passed. The shop returned one correct flow answer without a traced calculation. [Grade definitions and per-audience results](../examples/mechanic-training/integrated-tool-qualification/panel/grading.md) · [Primary scores and trace bindings](../examples/mechanic-training/integrated-tool-qualification/panel/scores.json)

The independent parts exercise also found a distinction between a correctly selected tool and a correct commercial action. On its original guided local run the parts model requested identity, application and stock tools appropriately in three inquiries. Only one inquiry returned the requested product evidence, and it included an unsolicited quote. A separate deterministic parts API exercise passed all four fixture scenarios. [Parts methods, limitations and receipts](../examples/mechanic-training/integrated-tool-qualification/parts/method.md)

## Corrections after the first panel

Commit `2261952` added explicit required reporting units to tool discovery. Commits `d9f8d9a` and `1a6f4c9` bind instantaneous calculations to comparable observations and scope simultaneous-pair declarations to their own scan. Commit `a93fce1` requires an established series or parallel connection before offering either network calculation. A denial, uncertain connection or conflicting layouts suppresses the network calculation. Exposed reruns and disjoint transfer results are reported separately below.

Both agents improved from 15/24 to **17/24 on the exposed panel**. They withheld the cross-event shaft ratio and used the correct relationship for the parallel circuit. The owner had 16/24 and the shop 15/24 with the required tool and operands traced. One further correct response in each audience was the unmetered abstention. The report-unit correction made a conversion available, but both planners still nominated no calculation on that inquiry. These runs used 23 owner and 21 shop calls with zero recorded provider errors. [Exposed recheck scores](../examples/mechanic-training/integrated-tool-qualification/recheck/scores.json)

Clean production builds passed for `2d6d867` and `1a6f4c9`. On a clean export of the latter, 1,070 unit tests passed and one historical Git-object check skipped. The signed historical scores reproduced in the Git checkout. All application captures ran on loopback using isolated PostgreSQL, test credentials and local inference. No Vercel deployment, licensed-data acquisition or hosted provider call took place.

On **eight disjoint transfer inquiries**, candidate `1a6f4c9` earned **3/8 owner and 3/8 shop**. Both agents rejected incomparable shaft observations, computed a ratio from a valid pair, and computed power from matched electrical measurements. Two positive calculations per role were traced. Both agents still failed to explain missing network topology or mismatched electrical samples adequately, selected the wrong endpoint when evaluating a measurement interval, and missed a reporting conversion and an unbranched series relationship expressed in unfamiliar language. The exposed improvement therefore establishes two specific repairs. It does not establish reliable tool selection across unfamiliar inquiries. [Fresh scores and grading](../examples/mechanic-training/integrated-tool-qualification/transfer/grading.md) · [Fresh first replies](../examples/mechanic-training/integrated-tool-qualification/transfer/first-attempt.jsonl)

The next engineering change should carry the requested output, the evidence for each operand, and the applicability decision through to the final reply. A bounded selector must be able to communicate which measurement is missing, why a calculation is invalid, which limit governs the result, and whether all requested outputs were delivered. Validate those contracts across unrelated systems before running another release assessment. Gate 3 is the first unmet sequential gate.

## Commercial intent verification

Commit `a1d89df` grounds the component and quantity in the customer request and permitted source records, and requires affirmative commercial intent before producing a reviewable draft. All three original provider-backed commercial inquiries passed on the corrected clean local build. The identity, application and stock inquiries remained read-only. Five further precommitted controls passed, including explicit quote and order requests that produced review-only drafts with the correct quantities. The separate deterministic API suite passed four fixture scenarios, with replay, tenant and quota checks. These measurements cover the synthetic dataset and local model. The previous failed provider arms are preserved alongside the successful runs. [Commercial qualification and raw receipts](../examples/mechanic-training/integrated-tool-qualification/parts/method.md)

The full-suite architecture check caught the recovery run service crossing the repository’s 500-line limit. Commit `0dab28c` moved scoped parts evidence execution and draft projection into the parts evidence module, bringing the run service down to 427 lines. The size limit remains enforced. The final clean export passed 1,070 unit tests with one historical Git-object check skipped. The full development checkout passed all 1,322, including that check. Its clean production build also passed the three model-backed parts replays, five intent controls and four deterministic product scenarios after extraction. [Regression receipt](../examples/mechanic-training/integrated-tool-qualification/regressions.json) · [Final commercial checks](../examples/mechanic-training/integrated-tool-qualification/parts/modular-grades.json)

## Implementation and qualification file index

- [agent-interpretation.ts](../modules/demand-recovery/domain/agent-interpretation.ts), [parts-read-intent.ts](../modules/demand-recovery/domain/parts-read-intent.ts), [parts-solution.ts](../modules/demand-recovery/domain/parts-solution.ts), [retailer-capabilities.ts](../modules/demand-recovery/domain/retailer-capabilities.ts), [cognitive-investigation.ts](../modules/mechanic-intelligence/domain/cognitive-investigation.ts), [engineering-composite-tools.ts](../modules/mechanic-intelligence/domain/engineering-composite-tools.ts), [engineering-plan-options.ts](../modules/mechanic-intelligence/domain/engineering-plan-options.ts), [engineering-plan.ts](../modules/mechanic-intelligence/domain/engineering-plan.ts), [engineering-question.ts](../modules/mechanic-intelligence/domain/engineering-question.ts), [engineering-tools.ts](../modules/mechanic-intelligence/domain/engineering-tools.ts), [measurement-sample.ts](../modules/mechanic-intelligence/domain/measurement-sample.ts), [resistor-topology.ts](../modules/mechanic-intelligence/domain/resistor-topology.ts)
- [recovery-agent-provider.ts](../lib/enterprise/recovery-agent-provider.ts), [recovery-agent-runs.ts](../lib/enterprise/recovery-agent-runs.ts), [recovery-parts-evidence.ts](../lib/enterprise/recovery-parts-evidence.ts)
- [capture-parts-http.mjs](../scripts/mechanic-transfer/capture-parts-http.mjs), [cognitive-model.swift](../scripts/mechanic-transfer/cognitive-model.swift), [grade-parts-intent.mjs](../scripts/mechanic-transfer/grade-parts-intent.mjs), [grade-tool-panel.mjs](../scripts/mechanic-transfer/grade-tool-panel.mjs), [inventory-diagnostic-methods.ts](../scripts/mechanic-transfer/inventory-diagnostic-methods.ts), [inventory-engineering-tools.mjs](../scripts/mechanic-transfer/inventory-engineering-tools.mjs), [parts-local-transport.cjs](../scripts/mechanic-transfer/parts-local-transport.cjs), [qualify-parts-local.mjs](../scripts/mechanic-transfer/qualify-parts-local.mjs)
- [cognitive-method-discovery.test.ts](../tests/cognitive-method-discovery.test.ts), [engineering-composite-contract.test.ts](../tests/engineering-composite-contract.test.ts), [engineering-reporting-field.test.ts](../tests/engineering-reporting-field.test.ts), [engineering-tool-registry.test.ts](../tests/engineering-tool-registry.test.ts), [parts-tool-registry.integration.ts](../tests/parts-tool-registry.integration.ts), [resistor-topology.test.ts](../tests/resistor-topology.test.ts), [workshop-comparable-samples.test.ts](../tests/workshop-comparable-samples.test.ts)
