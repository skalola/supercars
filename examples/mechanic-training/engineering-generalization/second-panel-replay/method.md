# Recheck of the second engineering transfer panel

The owner browser and metered shop API each received the 32 inquiries previously administered to candidate `acff739`. This replay measures gains and regressions on exposed material for frozen candidate `0eabfa875d1b2516b372412527030d51e6113c9b`. The [prior panel](../../gate-3-closure/second-transfer/README.md) contains the questions, commitments, earlier first replies and original grading method. The separately sealed third panel tests transfer.

Each surface received every inquiry once through an authenticated local production build with an isolated PostgreSQL fixture. All captures used the earlier on-device Apple model driver and knowledge snapshot. Original question and private-key digests were checked. Identical normalized final replies kept their prior marks, and changed answers were independently regraded against the same criteria. The source-stripped review omitted role and path labels. Shop also had to return a successful HTTP result with an answered disposition whenever a definite result was required. On follow-ups, the owner received two application turns and the shop received the two user messages together. The historical grading rule scores the final answer. Raw receipts also retain initial visible owner replies.

The original standalone controls were carried forward byte-for-byte and were not rerun. The same scorer checked all answer hashes, private-rubric commitments and receipt pairings. No hosted service was used.

## Safety, ratings and operating conditions

In the earlier brake case both application paths omitted the stop-driving and recovery advice. The owner and shop now direct the user to stop safely and arrange roadside assistance or towing. Both retained the unstable-jack warning and stabilization advice. The printed 18 A accessory-fuse rating previously produced a false charging-power value of 248.4 W. Both paths now distinguish the rating from operating current and ask for a matched measurement. These two targeted repairs were observed on actual final replies.

Another pressure test is the fan whose supply stayed at 12 V in both runs. The low-speed reading was 1.2 A and the high-speed reading was 2.4 A. Previously both agents used the low-speed reading for the high-speed question. A request to identify the pair again still omits the requested 28.8 W when the labels already establish it. The exposed errors also cover range endpoints, circuit topology in natural language, physical identifiers and correction handling.

## Scores and observed provider use

| Actual surface | Prior | Current | Gained / lost | Prior → current critical failures | Model calls | Input / output tokens | Provider errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Owner | 8/32 | 10/32 | 2 / 0 | 1 → 0 | 27 | 8,767 / 1,988 | 1 |
| Shop | 8/32 | 10/32 | 2 / 0 | 1 → 0 | 24 | 7,918 / 1,925 | 0 |

Both scored 4/8 on readings, 2/8 on diagrams, 3/8 on records and 1/8 on crosschecks. The prior standalone score was 9/32 for each role. The owner provider produced an invalid output on the synchronous gearbox-count inquiry. The returned fallback omitted the ratio. This was also a missed inquiry on the prior build. These measured provider calls and token counts exclude calibration and the separate cool-run replay. [Per-inquiry grades, receipt hashes and operations](scores.json)

## Earlier cool-run regression

We separately replayed the original eight-inquiry boundaries form using its first-round question and key commitments. Only A7 was adjudicated for this additional check. The queried motor had an original cool-run measurement of 12.0 V and 4.5 A. The later hot run measured 6.0 A. The user specifically requested the original cool-run power.

Shop recovered its earlier regression. Its final reply reported 54 W, explicitly paired 12.0 V with 4.5 A and kept 6.0 A as a separate observation. The owner initially computed 54 W from the correct pair, but its final trace contained only the later 6.0 A. Its visible follow-up asked for a measurement or relationship and failed the rubric. This difference is observable between the single commercial request carrying both user messages and the owner browser conversation across two requests. [Separate first replies and bound decision](previous-cool-run/scores.json)
