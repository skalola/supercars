# Gate 3 engineering tool qualification

The owner Assistant and the shop API share a revised engineering evaluator. The candidate for this evaluation is `05e7e16848df814abbf8d3128525f1073d672b54`. All provider and application runs described here used local qualification infrastructure.

## Release decision

**Gate 3 remains open.** Both augmented agents scored below standalone across the 32 fresh inquiries. Each of the four arms passed its single critical brake case, but the application still produced an invalid power calculation when operating points differed. The candidate remains local. Later release gates and Vercel remain on hold. Hosted Groq qualification requires an authorized nonproduction credential.

| Fresh, paired first replies | Standalone, owner cohort | Actual owner | Standalone, shop cohort | Actual shop |
|---|---:|---:|---:|---:|
| Core | 6/24 | 4/24 | 6/24 | 6/24 |
| Supplement | 4/8 | 0/8 | 4/8 | 1/8 |
| Combined | **10/32** | **4/32** | **10/32** | **7/32** |

The two cohorts used the same questions and model, and each score requires a complete answer. No provider errors were recorded on the fresh assessment. These are local engineering transfer results. The questions do not establish ASE exam performance or commercial readiness.

## What failed before the changes

The pre-change panel used the same runtime code as starting revision `c16c7d9`. Its application export was built at `0dab28c`; the baseline report traces the intervening evidence-only changes. Each audience scored as follows. Columns represent standalone, standalone with engineering tools, tools plus verified knowledge retrieval, and the actual application respectively.

| Previously administered inquiries | Standalone | Engineering tools | With retrieval | Actual application |
|---|---:|---:|---:|---:|
| Engineering (24) | 9 | 16 | 16 | 17 |
| Unfamiliar at first administration (8) | 2 | 2 | 2 | 3 |

Adding tools rescued numerical answers, but sometimes replaced a correct draft with a valid calculation for the wrong question. Adding retrieval produced no net score improvement on these forms. The [controlled comparison](../examples/mechanic-training/gate3-closure/baseline/method.md) includes grading sensitivity, model behavior and limitations. The [failure attribution](../examples/mechanic-training/gate3-engineering/failure-attribution.md) traces the five misses on each channel to reporting-unit scope, failure to communicate noncomparability, lost interval bounds, unexplained ambiguity about resistor connections and a false ohmmeter safety trigger.

## What changed on both application paths

The [owner route](../app/api/mechanic/reason/route.ts) and [shop route](../app/api/v1/intelligence/evaluate/route.ts) consume the [shared evaluator](../lib/mechanic-assistant/evaluate-provider-trial.ts). Its [quantity resolver](../modules/mechanic-intelligence/domain/engineering-quantity-request.ts) retains reporting units and bounds. Its [circuit resolver](../modules/mechanic-intelligence/domain/circuit-request-result.ts) checks connectivity, corresponding measurements and actual resistance-testing hazards. The [comparison logic](../modules/mechanic-intelligence/domain/requested-comparison.ts) preserves a requested verdict, margin and percentage reference. A verified answer carries its calculation receipts. A withheld calculation can carry a specific missing prerequisite to the user.

Examples from the implementation regressions illustrate the scope. A supplied range of 14–23 °C converts endpoint by endpoint to 57.2–73.4 °F. Two resistors of 12 Ω and 24 Ω across the same pair of nodes yield 8 Ω. The same ratings across an explicitly unbranched chain yield 36 Ω. If voltage and current were recorded under different loads, the evaluator can request both at the same operating point. The fresh application assessment tests whether the same principles survive different wording. See the [quantity tests](../tests/engineering-quantity-request.test.ts) and [circuit tests](../tests/engineering-circuit-result.test.ts).

The [changed paths](../examples/mechanic-training/engineering-generalization/changed-paths.txt) identify the runtime callers, mechanism changes, test harnesses and baseline evidence through the candidate freeze. The [gate criteria](../examples/mechanic-training/engineering-generalization/criteria.md) distinguish the prior acceptance requirements from the proposed numerical target. All previously administered inquiries are development regressions. Only first exposure to the new sealed forms counts toward generalization.

## Build and regression verification

The frozen Git export built successfully for production. Its unit run recorded 1,086 passes, zero failures and one skip. The skipped receipt-binding test requires a historical Git object that an export does not contain. The working checkout, including local tests beyond the export, passed 1,338 of 1,338 with zero skips. The two totals describe different test inventories. TypeScript validation passed.

The historical learning experiment again scored 12/12 before and after verified procedure publication. Reuse reduced provider calls from 12 to zero. Supplier revision, rollback, withdrawal and evidence permissions passed on both channels. The local commercial qualification passed its three original and five additional controls for parts, fitment, read-only stock and draft scope. Ten browser/API tests passed, including session and tenant boundaries, billing, direct brake-loss triage and stopping unsafe physical access. The browser run used a dedicated artifact directory after an earlier parallel Playwright run lost a trace file. One non-emergency control exercised a fallback after malformed local-model output. The [build and unit receipts](../examples/mechanic-training/engineering-generalization/build-regressions.json) identify the frozen and working-checkout results separately.

[Preservation receipts](../examples/mechanic-training/gate3-engineering/preserved-regressions.json) include the exercise conditions, evidence scope, provider counts, safety checks and harness incident.

## Recheck on previously administered inquiries

Each agent improved from 17/24 to **22/24** on engineering and from 3/8 to **8/8** on the earlier transfers. Across the 64 final replies, 22 previously failing replies passed, 38 retained a pass, two remained incomplete and two lost credit. Both agents still missed the distinction between an alignment measurement sheet and a parts invoice. Both lost a previous success on rim speed from diameter and rotation rate. The first owner reply in a corrected inquiry also missed the need for resistance. Requiring that intermediate answer as well would give the owner 21/24. See the [paired recheck and strict operation scoring](../examples/mechanic-training/gate3-closure/recheck/method.md).

## Where generalization still breaks

- **Binding observations to conditions.** A fresh power answer combined voltage and current at different speeds. Units and arithmetic can both be correct while their physical premise fails. Before multiplying, both paths need to establish the same component and compatible operating point, and return the missing condition when that fails.
- **Keeping bounds and uncertainty through selection.** In one fresh case the assistant used a nominal value despite uncertainty extending across a limit. In another, an independent replay found both endpoints but offered subtraction for an interval conversion. The requested result and its uncertainty need to constrain the permissible operation as well as the answer.
- **Applying a correction across turns.** For an explicit correction, the owner lost the still-valid voltage and the shop used the superseded current. Only the changed observation should be replaced, with its identity and operating point retained. The two paths also diverged on when to ask for clarification.
- **Getting the verified result to the user.** The owner could divert a missing-input inquiry to generic guidance while the shop delivered a relevant prerequisite. A correct internal refusal or available backend operation cannot earn credit when the first visible answer omits it.

The next qualification should exercise these shared conditions with a newly sealed panel. The current forms have now been seen and are suitable for regression checks. Hosted performance, fleet-wide coverage and ASE-level competence remain unverified.

The [independent assessment method](../examples/mechanic-training/gate-3-closure/fresh/method.md) describes the sealed questions, scoring and audience differences. The [paired scores](../examples/mechanic-training/gate-3-closure/fresh/scores.json) reproduced byte for byte from the submitted first replies and hash-bound decisions. The [per-inquiry attribution](../examples/mechanic-training/gate-3-closure/fresh/stage-attribution.json) separates visible outputs and calculation receipts from inferred failure stages.
