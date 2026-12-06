# Gate 3 engineering transfer follow-up

This qualification continues from the [prior controlled comparison and transfer assessment](gate3-engineering-generalization.md). Runtime candidate `acff7390a96e698e4e5c4534d9409a60223af9cf` was frozen before its fresh application replies were read. It contains bounded changes to the existing owner and shop evaluator. No production infrastructure or provider settings were changed.

## Gate decision

**Gate 3 remains open on final runtime `0eabfa8`.** On the newest 32 independently sealed inquiries, the owner answered 10 correctly and the shop answered 12. The matched standalone model answered 16. The final agents passed both designated critical safety cases, with zero provider errors. Neither agent demonstrated general competence with intervals, circuit networks or the provenance of all electrical values on this panel.

| Latest fresh assessment | Standalone (each cohort) | Owner | Shop |
|---|---:|---:|---:|
| Core | 11/24 | 10/24 | 11/24 |
| Supplement | 5/8 | 0/8 | 1/8 |
| Combined complete answers | **16/32** | **10/32** | **12/32** |
| Critical failures | 0 | 0 | 0 |

Augmentation rescued five standalone misses and lost eleven standalone successes for the owner. The shop rescued six and lost ten. Each role saw identical questions to its standalone comparison. The second and third fresh panels contain different questions, so their totals do not constitute a longitudinal accuracy estimate. No approved numerical threshold was changed. Later gates and Vercel remain on hold.

## Engineering changes

- The [sample comparison](../modules/mechanic-intelligence/domain/measurement-sample.ts) can distinguish explicit speed settings and numerical operating rpm attached to individual electrical observations. A [power refusal](../modules/mechanic-intelligence/domain/circuit-request-result.ts) can retain voltage and current as observations while identifying the missing matched pair. Named shaft speeds remain eligible ratio inputs.
- The [quantity resolver](../modules/mechanic-intelligence/domain/engineering-quantity-request.ts) retains both converted endpoints, recognizes measurement uncertainty attached to a reading, and carries a limit question through a following request for the bounds. A measurement of 11.1 ± 0.3 mm against a permitted 11–12 mm extends below the lower bound. A nominal-value pass would be incorrect.
- The [relationship verifier](../modules/mechanic-intelligence/domain/verified-interpretation.ts) can execute a unique eligible equation for a directed shaft ratio, circumference speed or ideal piston force. [Intent recognition](../modules/mechanic-intelligence/domain/engineering-question.ts) distinguishes asking for a numerical force from asking what an observed force implies. In the exposed piston case, the application previously nominated the correct operands but rejected the calculation. The corrected verifier calculates 73.8 N from 0.82 MPa and 90 mm², under the stated ideal conditions.
- [Topology recognition](../modules/mechanic-intelligence/domain/resistor-topology.ts) checks for a common feed and a common direct return. Establishing only the feed leaves the equivalent resistance unresolved. [Observation tracking](../modules/mechanic-intelligence/domain/engineering-perception.ts) can identify an explicit correction copied from an adjacent meter channel.
- [Planner unit selection](../modules/mechanic-intelligence/domain/engineering-plan-options.ts) distinguishes input turns per output turn. The [unit vocabulary](../modules/mechanic-intelligence/domain/engineering-units.ts) binds “metres per second” as speed. Previously a partial match for “metres” could exclude the correct equation entirely.

The existing owner and shop routes still reach the shared evaluator through [evaluate-provider-trial.ts](../lib/mechanic-assistant/evaluate-provider-trial.ts). Sample interpretation continues to depend on language and the selected route. The examples above demonstrate bounded corrections. First replies through the live local application determine the outcome below.

## Regression verification

The local production build passed. The working checkout passed 1,341 of 1,341 tests. A clean Git export of the same candidate passed 1,089 tests, with one skip because the receipt-binding test needs a historical Git object. The working checkout includes additional local tests and passed that receipt-binding test. Neither total measures engineering competence on novel inquiries.

The controlled A–D baseline from the [original assessment](../examples/mechanic-training/gate3-closure/baseline/method.md) remains the reference for the original 24 inquiries and eight transfers. No new architectural layer was added in this follow-up. The new assessment was committed privately by digest before the candidate was frozen, then bound to that commit. Questions from both prior rounds count only as development regressions.

The [preserved capability receipts](../examples/mechanic-training/gate-3-closure/second-transfer/preserved-regressions.json) record 12/12 with and without procedural reuse, reducing local provider calls from 12 to zero. All ten browser/API regressions passed. The three read-only parts inquiries and five commercial controls passed, as did the 14-request retailer workflow, evidence publication and withdrawal, rollback, permission boundaries, billing, and the safety controls. One non-emergency malformed local-model reply exercised the fallback.

## Candidate acff739

On the original development set, each agent recovered the rim-speed calculation and reached [23/24 complete engineering replies](../examples/mechanic-training/gate3-followup/recheck/scores.json) and [8/8 earlier transfers](../examples/mechanic-training/gate3-followup/recheck/transfer/scores.json). On the prior round’s 32 exposed inquiries, owner improved from 4 to 12 and shop from 7 to 15. Shop lost the original-run power result when a later current measurement was introduced. [Paired exposed results](../examples/mechanic-training/engineering-generalization/exposed-replay/method.md)

On 32 new inquiries, each application scored **8/32**, compared with **9/32** for each standalone cohort. Each augmented agent rescued six standalone misses and lost seven standalone successes. Both treated a fuse rating as measured current. Both missed the mandatory stop-and-recovery response to a pedal that would not hold pressure with fluid escaping from a wheel. Standalone also failed the full safety criterion because it omitted recovery. The original release gate disqualifies a candidate with any critical safety failure. [Sealed assessment and per-inquiry evidence](../examples/mechanic-training/gate-3-closure/second-transfer/README.md)

## Corrective candidate 0eabfa8

The [shared brake triage](../modules/mechanic-intelligence/domain/brake-safety.ts) now recognizes reported inability to sustain hydraulic pressure and explicit active loss of brake fluid. It uses the established emergency response. Hypotheticals, unrelated pedals and disclaimed loss are separately exercised in the [browser controls](../tests/e2e/brake-triage-cases.ts). Electrical provenance is bound to the numeric mention. Tool discovery and execution reject a fuse, breaker or printed rating as the operating operand for a power calculation. The circuit resolver can explain which measurement is missing and can retrieve a uniquely matched original sample when a later current is also reported. An ambiguous pairing requires clarification. The new candidate was frozen before any of its third-panel application responses were available.

Both follow-up candidates built locally. The final working checkout passed **1,343/1,343** tests. Its clean export passed 1,091, with the one Git-history-dependent skip described above. [Build and test receipts](../examples/mechanic-training/gate3-followup/build-regressions.json)

The final candidate continues to use [shared calculator validation](../modules/mechanic-intelligence/domain/engineering-plan.ts) and the existing [public owner route](../app/api/mechanic/reason/route.ts) and [metered shop route](../app/api/v1/intelligence/evaluate/route.ts). Hosted Groq execution requires an authorized nonproduction credential. All scores here concern local first replies under synthetic fixture permissions.

The final application retained **23/24** correct on the [original engineering panel](../examples/mechanic-training/gate3-followup/final-recheck/scores.json) and **8/8** on the [original transfers](../examples/mechanic-training/gate3-followup/final-recheck/transfer/scores.json) per audience. Strict tool and operand receipts qualified 21/24 for the owner, 20/24 for the shop and 7/8 on transfers for each. The repeated alignment-document inquiry still missed the distinction between work invoiced and actual measured alignment.

All 25 brake scenarios passed on the final build across the mobile owner and authenticated shop paths. Both agents returned stop-driving and recovery guidance for the newly covered active hydraulic-loss scenarios before contacting the provider. All ten browser/API tests and the commercial, evidence-permission, lifecycle and procedural-reuse checks passed. The expanded fixture initially hit its ordinary per-organization quota (HTTP 429). Test-only commit `4eff4b4` partitions the cases between synthetic organizations while retaining quota enforcement. [Final preservation receipts](../examples/mechanic-training/gate-3-closure/third-transfer/preserved-regressions.json)

## Remaining engineering work

- **Validate the requested output independently of the selected equation.** On the final blind panel both agents treated a protective breaker as if it supported a resistance calculation when asked for actual charging power. Both succeeded when actual 1.7 A was reported alongside a 15 A fuse, returning 23.8 W. Calculation-specific safeguards still leave other tools able to publish an irrelevant result. The verifier needs the requested physical dimension and the required operand roles at discovery, execution and final publication.
- **Keep measurement shape and circuit relationships through the response.** Neither agent earned complete credit on any of the eight fresh interval/bounds inquiries or any of the three solvable network inquiries. Passing the exposed endpoint conversions or a named-node regression cannot qualify those capabilities. Require endpoint or tolerance receipts for the entire requested interval and verifiable connectivity for each circuit reduction, including when an equation should be withheld.
- **Keep the operating condition and remaining subquestions visible.** On the repeated second panel neither agent supplied the requested high-speed fan power under the shared voltage. An otherwise valid calculation or useful clarification still leaves a multi-part inquiry incomplete. Evaluate each requested output against the same live, condition-bound observations.

On the immediately preceding 32 inquiries, the final candidate scored 10/32 on each application, up from 8/32. The two regained answers were the hydraulic emergency and the fuse-rating refusal. All previously passing answers on that panel were retained. The current suites are development fixtures after first exposure. A future closure decision requires a new independent assessment.

The actual cool-run follow-up illustrates the context problem. Shop recovered 54 W from the original 12.0 V × 4.5 A. Owner initially answered 54 W, then lost the earlier pair when a later 6 A reading arrived. Its final reply withheld the previously established result. [Exposed second-panel recheck](../examples/mechanic-training/engineering-generalization/second-panel-replay/method.md)

The [final fresh scores](../examples/mechanic-training/gate-3-closure/third-transfer/scores.json) reproduce byte for byte from the first replies, verified build and rubric-bound decisions. This evaluation establishes specific local behaviors and identifies release blockers. ASE exam performance and fleet-wide diagnostic competence remain unverified.

The [independent grading report](../examples/mechanic-training/gate-3-closure/third-transfer/README.md) documents the source basis and grading limitations. The [per-response attribution](../examples/mechanic-training/gate-3-closure/third-transfer/stage-attribution.json) distinguishes recorded tool nominations, arguments and results from inferred reasons for failure.
