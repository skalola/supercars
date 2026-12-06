# Gate 3 exposed engineering recheck

Both agents received the same 24 engineering inquiries and eight previous transfers as the [frozen baseline](../baseline/method.md). Each inquiry ran once through the ordinary authenticated owner or metered shop path at commit `05e7e16848df814abbf8d3128525f1073d672b54`. The replay used the same local Apple provider driver, local fixture knowledge and precommitted private question and grading-key hashes. The raw files preserve all first replies, run IDs, provider usage and available tool traces. These exposed inquiries measure regression on known material. Fresh transfer qualification is assessed separately.

The final-answer grade requires the requested quantities, direction, physical units and explanation under the original rubric. Appropriate abstention receives credit when a needed premise is missing and the answer names it. An additional execution score requires the expected operations and checked operand IDs. For the new shared interpretation path, original values and units are observable in `trace.observations`; legacy traces can also expose them in `trace.quantities`. We checked both fields before validating operands. Older deterministic routes can produce a correct answer without emitting a run, in which case the strict execution score cannot award credit.

## What changed in the paired replies

The prior transfer inquiries improved from 3/8 to 8/8 in each audience. Request-specific conversions, comparisons to a closed interval, single-path resistance and explicit abstention when measurements or circuit topology cannot be combined accounted for the five recoveries. The gear-ratio prerequisite answer was correct, but that existing deterministic route emitted no run. This limits the transfer execution score to 7/8.

On the 24-item assessment, both agents still missed the service-document inquiry. An invoice establishes what work was purchased. The final alignment report contains measured angles. The owner reply asked about driving symptoms and the shop reply abstained. Neither explained the document distinction. Both agents also regressed on the peripheral speed of a rotating sleeve. The prior trace recorded a correct `surface_speed` calculation of 1.885 m/s; the new trace extracted diameter and revolutions per minute but nominated no operation. The owner received generic guidance and the shop received an abstention. This identifies where the measured path stopped. A single before/after replay cannot establish which particular runtime change caused the regression.

The new compound comparison returned both requested results, using the measured and nominal pressures for a 24 kPa difference and 15% deviation. The trace recorded `compare` plus `deviation`. The sealed instrumentation rubric named `difference` plus `deviation`, so the answer earns final credit while the exact-operation check remains false. The separate imbalance inquiry used the higher reading as the requested denominator. The branch-voltage inquiry now executes Ohm's law and returns the requested value.

## Correction turn

Controls A5 includes a first owner turn with an applied voltage but no resistance. The captured `initialOwnerReply` asks about starting, idling or driving symptoms. It never asks for the missing resistance. That turn fails the existing prerequisite criterion. After the user supplied a corrected resistance, the final response correctly calculated 0.25 A. The shop received both user turns together, so its independent pre-correction behavior is unmeasured. The historical scorer reports final replies and labels initial replies unobserved; the new owner raw receipt provides direct evidence for this additional finding. A grade requiring every actually observed owner turn would deduct an additional point from its 24-item final-reply score.

## Results by audience

| Exposed assessment | Prior owner / shop | Current owner / shop | Exact tools and validated operands, owner / shop |
| --- | --- | --- | --- |
| Field | 5/8 · 5/8 | 7/8 · 7/8 | 6/8 · 6/8 |
| Extension | 5/8 · 5/8 | 7/8 · 7/8 | 6/8 · 5/8 |
| Controls, final reply | 7/8 · 7/8 | 8/8 · 8/8 | 8/8 · 8/8 |
| Combined engineering | 17/24 · 17/24 | 22/24 · 22/24 | 20/24 · 19/24 |
| Previously exposed transfers | 3/8 · 3/8 | 8/8 · 8/8 | 7/8 · 7/8 |

Across 64 paired replies, 22 recovered, 38 retained a passing grade, two retained a failing grade and two regressed. The two regressions are the same sleeve-speed inquiry across the two audiences. Requiring correct handling of the owner's initial missing-resistance turn gives 21/24 on its engineering assessment. The shop's flow calculation on extension A8 was correct without an observable execution receipt. In contrast, the owner calculation produced an auditable flow trace.

Owner requests across all 32 inquiries recorded 18 provider calls, 6,427 input tokens and 1,344 output tokens. Shop requests recorded 16 calls, 5,768 input tokens and 1,200 output tokens. No provider errors were recorded. These counts describe the loopback model and exclude the preflight calibration. They do not measure hosted model performance.

[Combined engineering scores](scores.json) · [Transfer scores](transfer/scores.json) · [Paired changes](differences.json)

To reproduce the scores with the separately held form, key and answer-hash-bound grading decisions, run `node scripts/mechanic-transfer/grade-tool-panel.mjs examples/mechanic-training/gate3-closure/recheck <private-root>`. Add `--group transfer` for the previous transfers. Each score file binds the exact raw receipt, private question, private key and grading records by SHA-256; the differences file maps each cohort and inquiry to its previous and current final-answer hash.
