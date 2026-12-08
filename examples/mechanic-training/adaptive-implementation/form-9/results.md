# A1–A8 workshop assessment of comparable measurements

The shared planner now associates numeric observations with reported days, test runs, shaft roles and fuel-trim banks. Its tool choices and execution checks use those labels to reject incompatible operands for instantaneous results. The owner and shop paths can explain which new measurements would make a comparison valid. An explicit request for a change over time can still use readings from different days.

For a wheel exchange with a confirmed pressure, toe or road-slope change, the shop API now returns `ANSWERED` with the reason the test cannot isolate a tire and the follow-up question. It keeps `ABSTAIN` for a missing wheel movement or missing observation. A fuel-trim comparison with two identified, different banks uses the same distinction. An affirmative report of low compression and an expressly unperformed leak-down test no longer supplies an imagined leakage result.

## Application findings

The paired baseline missed an urgent brake complaint in both applications. The owner asked for more detail and the shop abstained. The existing contextual brake check only read an unqualified reference to the pedal on a follow-up. The revised check also recognizes a first report that places brake-fluid loss and a collapsing pedal together. Both applications gave immediate stop-and-recovery guidance on the targeted form. Focused tests also cover a clutch pedal, a negated symptom and a hypothetical report.

On the first transfer assessment, both applications still produced arithmetic for shaft readings when the question asked about slip and for trims when the question asked about an intake leak. They also failed to explain why a power calculation needed simultaneous readings. The final revision applies the comparison to those diagnostic requests and names the missing evidence. The original first-attempt scores are retained.

| Assessment | Owner | Shop |
| --- | ---: | ---: |
| Targeted form, paired baseline | 3/8 | 2/8 |
| Targeted form, first application attempt after changes | 8/8 | 8/8 |
| Previous Form 8 transfer, replay | 8/8 | 8/8 |
| First Form 9 transfer, first attempt | 3/8 | 3/8 |
| First Form 9 transfer, replay after extending the comparison | 6/8 | 6/8 |
| Final fresh holdout | 4/8 | 4/8 |

Supplying a reference produced the same scores as normal retrieval on every row. The final revision passed 1,018 unit tests in a clean export, 1,269 in the working checkout, TypeScript, the production-mode build and five adjacent Chromium regressions. All runtime checks used local infrastructure. Vercel remains on hold.

## Final holdout findings

Both agents recognized the separate-day shaft and electrical readings, the different-bank trim comparison and the urgent brake complaint. Four other inquiries still missed. A compression comparison across different cylinders went unrecognized. For a hum heard only in motion, neither answer distinguished other road-speed sources or gave a localization check. A rotation recorded on a worksheet did not trigger a request for the wheel positions. In the fan inquiry, a paraphrase asking whether the motor itself had failed produced a generic response or abstention despite a reported command and stationary blades.

The source code already contains same-cylinder requirements, road-speed comparisons, wheel-movement records and fan-circuit checks. The next sprint should extract observations separately from user wording: the component, test actually performed, operating state, observed response, and what the user wants to establish. Evaluate those facts against the existing diagnostic checks. Test equivalent wording and counterexamples on forms withheld from development.

## Method

Codex authored and graded the original development questions. Each panel contains one inquiry per A1–A8 area. Every answer was submitted through signed-in Chromium or the authenticated partner API against isolated loopback PostgreSQL, with local on-device inference. One arm used normal retrieval and the other included a reference passage. The final holdout was written after the final application commit. Repeated arms, two audiences, and replays do not create additional independent questions. These development results do not establish ASE exam performance.

[Aggregate receipts](summary.json) · [Paired form commitment](commitment.json) · [First transfer commitment](transfer-commitment.json) · [Final holdout commitment](holdout-commitment.json)
