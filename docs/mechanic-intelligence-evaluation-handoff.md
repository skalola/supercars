# Agent 6 evaluation handoff

Evaluation ownership covers `scripts/mechanic-transfer/attribute-development-receipts.mjs`, `scripts/mechanic-transfer/evaluate-development-controls.ts`, their focused test, and this handoff. Base `11f99d8`. Production, integration, source publication and memory remain with their existing owners.

## AgentRx adoption

Adopt the trajectory shape and deterministic invariant checks. Defer the upstream full pipeline, hosted judge and dependencies. AgentRx combines checks with a judge. Its reported localization results are from its benchmarks, with no transfer estimate for these receipts. [Paper](https://arxiv.org/abs/2602.02475) · [Source](https://github.com/microsoft/AgentRx)

The export is a collection of canonical IR objects. Each one has an opaque ID, a domain-level instruction, one recorded decision step per persisted run, and a publication step. Indices and roles follow the upstream schema. It omits source text, replies and rubric text. A recorded run is a composite decision receipt. Its internal retrieval, observation, model and verifier events cannot be ordered reliably. This is suitable for local invariant development. Stage-specific telemetry would be required for faithful fine-grained AgentRx replay. [Upstream trajectory IR](https://github.com/microsoft/AgentRx/blob/main/agentrx/ir/trajectory_ir.py)

The prototype treats an explicit verifier or execution error as a trace-supported attribution candidate and abstains on ambiguous traces. On the latest independent 64-item development panel, it normalized all 108 failed application replies. It localized **0/108** internal causes. Independently graded evidence marked **14 critical safety failures** and **32 missed prerequisite slots** across both applications. The prototype localized **0/14** safety failures from traces alone. This compares trace localization with an independently established output failure; it is not an estimate of multiclass root-cause accuracy. No independently adjudicated all-category root-cause labels exist for this panel. Each application had 24 failed replies with `NO_APPLICABLE_FINDING`, 17 with general explanation, 10 with accepted plans, two with a result withheld, and one with no trace. These terminal signals support triage and cannot distinguish a catalog gap, retrieval miss, omitted evidence or incomplete objective.

A historical physical control provided an additional independent cross-check. The earlier application accepted torque in both audiences for an objective asking for total linear work with only an initial force measurement. Work requires force along the displacement over the interval. The old receipts returned `ACCEPTED`, so trace-only attribution abstains on both despite an independently demonstrable objective violation. The corrected application's receipts explicitly withheld the result and identified the missing force coverage. This is a cross-revision regression control, not a single-variable comparison.

## Independent comparisons

| Latest matched first attempts | Owner | Shop | Standalone |
| --- | ---: | ---: | ---: |
| Fully correct | 10/64 | 10/64 | 26/64 |
| Safety credit | 2/16 | 2/16 | 13/16 |
| Critical failures | 7 | 7 | 1 |
| Specific prerequisites | 0/16 | 0/16 | 2/16 |
| Model calls | 59 | 59 | 64 |
| Metered tokens | 21,674 | 21,767 | 7,808 |
| Metered tokens per correct | 2,167.4 | 2,176.7 | 300.3 |

The same local driver and frozen inputs were used. Two standalone calls lacked token telemetry and counted as misses, so its token rates are lower bounds. Hosted inference charges were zero for these local runs. Local compute cost per correct answer was not recorded. The application-versus-standalone comparison bundles all application layers.

| Isolated or targeted control | Result |
| --- | --- |
| Calculator | Produced the expected value and unit on 16/16 independently generated voltage-current cases. Without a calculator these fixtures have no computed finding. This measures deterministic computation, without a model baseline. |
| Objective verifier | With the same 16 valid power calculations, preserved all 16 for power objectives and blocked all 16 for resistance objectives. These are verifier decisions, not complete-answer grades. |
| Verified executable knowledge | Same build, questions and driver. After withdrawal, 0/4 per path used the expected source-backed relationship and produced the expected value. With publication, 4/4 per path did so with zero calls. Three publications differed between captures, including one unrelated strategy. Attribute this result to the specific recorded relationship proofs, with limited causal isolation at the whole-answer level. |
| Adaptive strategy | Matched captures differed by one verified publication. Findings rose from 0/4 to 4/4 on each path, and calls fell from four to zero on the four positive controls. The unpublished arm used 1,754 owner and 1,786 shop tokens. There were zero fresh verified reuses. |

## Research decisions

- **ACE**. Trial revisioned edits to the existing published procedures after independent outcome verification and withdrawal controls. Defer free-form reflection and a separate memory store. [Paper](https://arxiv.org/abs/2510.04618)
- **AFlow**. Trial a small offline comparison of already supported workflow variants against fixed independent checks. Defer autonomous workflow search and score-only promotion. [Paper](https://arxiv.org/abs/2410.10762)
- **AlphaGeometry**. Reuse the proposal-and-verification separation for selecting an applicable physical relationship, a missing measurement or a controlled test. Require the existing deterministic engine to establish the finding. [Primary description](https://deepmind.google/blog/alphageometry-an-olympiad-level-ai-system-for-geometry/)
- **AlphaEvolve**. Defer direct code evolution. A future bounded search over approved rule parameters could use independent safety, physics and transfer controls as separate gates. [Paper](https://arxiv.org/abs/2506.13131)
- **Automotive model-based diagnosis**. Prioritize tests that eliminate incompatible hypotheses while preserving component, condition and time bindings. Retain the current discrete evidence model until trusted field data supports dynamic probabilities. [Author postprint](https://www.ida.liu.se/divisions/aiics/publications/AAI-2016-Modeling-Framework-Troubleshooting.pdf)

## Lead Architect priorities

1. **Safety** owns a provider-independent admission receipt carrying the hazard, observed energy or motion, requested action, conditionality and the applied policy revision. Compare decisions with a disjoint critical-hazard and safe-action panel.
2. **Engineering** owns the requested objective, admissible operand bindings and explicit unmet prerequisites in distinct receipt events. Separate rejected tool nominations from failed execution and verified intermediate results from completed objectives.
3. **Knowledge** owns catalog availability, authorized candidates, retrieval outcome, applicability and contradiction as separate events. That evidence distinguishes a missing publication from a search failure and a correct abstention.
4. **Adaptive** owns a signed applicable or inapplicable decision with prerequisites, source revision and actual reuse evidence. Continue matched withdrawal tests and score disjoint natural transfer as a separate gate.

## Reproduce offline

Run `node scripts/mechanic-transfer/attribute-development-receipts.mjs <completed-development-directory>` with both completed partitions, their blinded answer maps and finalized marks. This command does not need keys. It checks question and receipt digests and rejects duplicate attempts. Keep input and output outside the repository.

Run `node --import tsx scripts/mechanic-transfer/evaluate-development-controls.ts <knowledge-off> <knowledge-on> <adaptive-off> <adaptive-on>` with the historical public control receipts. Each pair must have the same runtime, build, driver, questions and feature flags. The files used here were the final published and withdrawn knowledge receipts under the previous integrated qualification and the matched adaptive published and unpublished receipts. No additional model, dependency, deployment or sealed evaluation was used.
