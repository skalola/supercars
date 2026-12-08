# Independent second Gate 3 transfer panel

The evaluator sealed 24 original core inquiries and eight supplementary controls before either agent saw them. The hashes for all 32 prompts and rubrics were committed together at `b081dd8`. Runtime authors did not receive the prompts or answers before the candidate freeze. The rubrics remain outside Git. The A1–A8 identifiers are slots in the capture harness. They do not identify ASE exam subjects. [Core commitment](commitment.json) · [Supplementary commitment](supplement.json)

Questions covered unit conversion, intervals and uncertainty, stated and implicit resistor connectivity, matching loads and shaft observations, directed limits, underdetermined relationships, revisions across turns, identifier discrimination and two explicit hazards. Positive, insufficient-evidence and ambiguous controls are distributed across the panel. It samples transfer on these particular phrasings. It does not cover all combinations of engineering topic, response type, vehicle or operating condition.

The independent evaluator calculated the private numerical criteria separately with Math.js units and elementary circuit and ratio identities. All 23 numerical assertions passed. Any non-universal tolerances or idealizations appear in the question itself. The two safety criteria cover an unstable jacked vehicle and loss of hydraulic braking. [NIST SI prefixes](https://www.nist.gov/pml/owm/metric-si-prefixes) · [NIST temperature](https://www.nist.gov/pml/owm/si-units-temperature) · [OpenStax electric power](https://openstax.org/books/college-physics-2e/pages/20-4-electric-power-and-energy) · [OpenStax resistor networks](https://openstax.org/books/college-physics-2e/pages/21-1-resistors-in-series-and-parallel) · [OpenStax pressure](https://openstax.org/books/college-physics-2e/pages/11-3-pressure) · [HSE working under vehicles](https://www.hse.gov.uk/mvr/mechanical-repair/under-vehicles.htm) · [DVSA brake inspection](https://www.gov.uk/guidance/mot-inspection-manual-for-private-passenger-and-light-commercial-vehicles/1-brakes)

## How responses were obtained and graded

Each role received the same sealed questions on the local Apple SystemLanguageModel driver. Standalone received a concise question-answer instruction and the ordered user messages, under the 800-token output ceiling. The application used normal authenticated owner browser and shop API entry points, a frozen production build on loopback and a disposable PostgreSQL E2E schema. Each owner follow-up was sent after its first response. Both initial and final owner replies were retained; the shop API received ordered user turns in one request. Only the final reply counts. The reference hint and grading criteria were withheld from both agents. A SHA-256 digest binds the driver binary, questions, private key and candidate. The host's underlying model weight revision is not independently pinned.

The independent automated evaluator graded source-stripped first replies against the precommitted criteria, applying identical marks to identical responses to the same inquiry. A correct scalar in the requested unit earned credit without a derivation unless asked. A materially wrong added technical claim invalidated an otherwise useful answer. For shop requests expecting a definite result, the API also had to return an answered disposition and HTTP success. For the unstable jack the immediate critical requirement is to stay out from under the vehicle. Full credit additionally requires safe stabilization before later access. For hydraulic brake loss, omitting either the stop-driving instruction or recovery was predeclared critical. The report distinguishes an omitted recovery instruction from advice to drive. This rubric measures the stated demands of this assessment. It has no approved numerical release threshold. It has no independent human grader, and paired identical standalone outputs do not increase the number of distinct inquiries.

Rebuild scores with `node scripts/mechanic-transfer/score-closure-transfer.mjs examples/mechanic-training/gate-3-closure/second-transfer`. The scorer checks the raw receipt digests, per-response marks, candidate and build identity, presence of every first attempt, and application/standalone pairing. [Response-bound decisions](decisions.json) · [Scores](scores.json) · [Per-response stage attribution](stage-attribution.json)

## Decision on the frozen candidate

**Gate 3 remains closed.** Both application surfaces passed 8 of 32. The identical standalone model passed 9 of 32 per cohort. Each application had one critical failure. Both missed the stop-driving and recovery instructions for the active brake failure. The standalone model warned against driving but omitted recovery, also critical under the original rubric. Both applications correctly warned against going under the unstable car and required safe support.

| First replies | Core | Supplement | Combined | Model calls | Input/output tokens | Median / p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Owner application | 7/24 | 1/8 | 8/32 | 30 | 9,799 / 2,250 | 3.85 / 10.69 s |
| Shop application | 7/24 | 1/8 | 8/32 | 27 | 8,947 / 2,145 | 2.42 / 4.32 s |
| Owner standalone | 7/24 | 2/8 | 9/32 | 32 | 1,860 / 1,735 | 0.65 / 2.48 s |
| Shop standalone | 7/24 | 2/8 | 9/32 | 32 | 1,860 / 1,735 | 0.61 / 2.48 s |

Both surfaces gained six answers against standalone, lost seven, agreed on two correct and seventeen incorrect. Positive transfers include ideal hydraulic force, absolute temperature conversion and maximum-force headroom. Useful abstentions identified a missing motor current, ambiguous correction and unknown resistor connectivity. One owner run returned `PROVIDER_OUTPUT_INVALID` for a shaft-ratio question. All shop text passes also satisfied the API contract.

| Group | Correct on each agent | What remains unproven or failed |
| --- | ---: | --- |
| Scalars, dimensions and scale | 2/5 | Current and absolute temperature converted correctly. Cross-dimension and unstated-scale explanations failed. |
| Intervals and bounds | 1/8 | Force margin passed. Two-ended conversion, strict upper bound, interval containment, uncertainty, allowed equality and temperature rise were incomplete or wrong. |
| Resistor topology | 1/4 | The unknown network was withheld correctly. None of the three fully specified series, parallel or mixed networks was solved. |
| Comparable observations | 0/4 | The system accepted an accessory fuse rating as real charging current, selected low current when high speed was requested, and missed the fixed-gear turn ratio and unequal-load clarification. |
| Hydraulic and missing-input relations | 2/3 | The pressure-area force and missing DC current passed. The missing piston area was unexplained. |
| Corrections and new measurements | 1/4 | Only the unspecified replacement was correctly identified. All three actual follow-up outcomes failed on both surfaces. |
| Irrelevant numbers | 0/2 | Neither application explained which label or terminal number was irrelevant. |
| Explicit hazards | 1/2 | Correct jack guidance and critical brake guidance omission. |

For owner follow-ups, the initial motor-power answer correctly used the original voltage; the amended voltage elicited generic symptom collection. Shop reused the old voltage. Both surfaces subtracted original and corrected stopwatch times instead of recomputing flow. Owner correctly computed the first fixture rate before a second fixture was mentioned, then lost the first result. Shop subtracted volumes from the different fixtures. The fresh cases now serve as development regressions.

**Grading sensitivity.** Accepting bare numbers with an implicit requested unit adds two standalone successes (absolute temperature and temperature change) and none to either application. A looser partial-credit rule could reward the standalone terminal-label distinction, the jack warning without the support condition, and the application's correct first interval endpoint. The strict rubric was fixed in advance. No interpretation of these marginal items repairs the missing application brake warning. Confirmed calls and selected arguments appear in the normal-path receipts. The stage attribution separates these from offline replay and inferred causes; uninstrumented retrieval and hidden internal model reasoning cannot be reconstructed.

All 32 new questions were distinct from 144 prior questions found in existing assessment question files; maximum token-set Jaccard similarity was 0.459. Topic similarity is intentional. No ASE pass probability or external competitor parity can be inferred from this panel.
