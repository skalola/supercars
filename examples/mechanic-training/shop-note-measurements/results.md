# Reading measurements from shop notes

Both local agents recovered the A6 blower and A7 refrigerant decisions on the reworded workshop form at v142. Six other first replies stayed identical to v141. Both agents earned **2/4** on additional wording written after the change. The missed examples used compact meter notation and a conversational recovery ticket.

| First-reply criterion, per agent | Before | After |
|---|---:|---:|
| Previously seen reworded A1–A8 form | 0/8 | 2/8 |
| Five development probes on readings and missing evidence | 0/5 | 5/5 |
| Familiar workshop control form | 8/8 | 8/8 |
| Separate wording check after implementation | — | 2/4 |

The blower reply identified the feed as the larger loss and calculated 11.1 V at the motor. The recovery reply calculated a 160 g shortfall and kept leak location and compressor performance open. When the return measurement alone was missing, both replies retained the source and feed readings and asked for the return drop under the same load. [Workshop criteria](../workshop-language-review/rubric.json) · [Workshop replay](./language-replay-v142.json) · [Development criteria](./probes.json) · [Baseline replies](./consumer-investigation-routing-v141.json) · [Final replies](./consumer-investigation-routing-v142.json)

The separate four-inquiry check was scored without further tuning. Both agents handled a fan voltage log with the values before the meter locations, and a machine record with the label and recovery masses in different units. Neither solved the short meter log using “B+” and “B-” or the ticket using “factory fill” and “pulled out.” The partner abstained on those two. These are internal workshop checks. Blind owner grading is still pending. [Additional inquiries and criteria](./fresh.json) · [Recorded first replies](./fresh-consumer-investigation-routing-v142.json)

## Implementation and regressions

The shared reader binds each voltage to the battery or two directed endpoints. It binds each mass to a label or vehicle recovery, and checks the reported operating or recovery condition before using the existing arithmetic. It rejects conflicting device names, proposed measurements, a mass from a supply bottle, and paths with the wrong polarity. A later reply can supply a missing measurement while retaining earlier readings. [Reading extraction](../../../modules/mechanic-intelligence/domain/shop-note-measurements.ts) · [Comparison and follow-ups](../../../modules/mechanic-intelligence/domain/workshop-quantity-balance.ts) · [Regression tests](../../../tests/workshop-quantity-balance.test.ts)

Both agents reproduced every prior reply on the eight familiar controls, eight original workshop cases, seven earlier quantity probes, seven brake and misfire probes, and 32 earlier workshop inquiries. The separate choice audit stayed at 36/38 for each agent. All 1,197 local tests, TypeScript and targeted ESLint passed. The evaluation ran locally with zero provider calls. Vercel remains on hold.
