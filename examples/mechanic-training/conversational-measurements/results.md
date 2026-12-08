# Following a measurement across sentences

Each local agent met all four first-reply criteria from the preceding sprint, up from two. On the pump note, both retained the three reported numbers and asked about units, a common loaded test and complete feed and return paths. Confirming only the units leaves the load and path questions open. Confirming all three gives 12.8 V at the pump. On the A/C note, both linked “everything that was in it” to the preceding vehicle recovery and found a 150 g shortfall against the vehicle label. [Previous criteria](../workshop-record-fields/fresh.json) · [Initial replies](../workshop-record-fields/fresh-consumer-investigation-routing-v144.json) · [Replay](./previous-replay-consumer-investigation-routing-v145.json)

| First reply, each agent | v144 | v145 |
|---|---:|---:|
| Previous four workshop notes | 2/4 | 4/4 |
| Development probes specified before implementation | 0/3 | 3/3 |
| Four additional inquiries written after implementation | — | 2/4 |
| Reworded A1–A8 workshop form | 2/8 | 2/8 |
| Familiar A1–A8 controls | 8/8 | 8/8 |
| Familiar choice audit | 36/38 | 36/38 |

The additional inquiries tested mixed units, a partial recovery, a service writer's approximate recovery amount and a pump note where the owner explicitly questioned the units. Both agents asked for the missing conditions in the mixed-unit note and withheld a charge verdict for the partial recovery. Neither explained why refrigerant left in the system makes the original shortage indeterminate in the service writer's wording. Neither supplied the requested shop questions for the owner's explicitly uncertain pump note. The consumer gave generic follow-ups and the partner abstained. These outputs were scored before any further changes. [Additional criteria](./fresh.json) · [Recorded replies](./fresh-consumer-investigation-routing-v145.json)

Both interfaces use the same local code for these decisions. An omitted unit stays unknown until confirmed. The A/C reader resolves a statement about all or part of the removed material against the immediately preceding removal. The tests include a changed subject, a nonvehicle source, a conflicting recovery status, and numbers with incompatible units. [Circuit note reader](../../../modules/mechanic-intelligence/domain/informal-circuit-readings.ts) · [Recovery interpretation](../../../modules/mechanic-intelligence/domain/refrigerant-charge-review.ts) · [Regression tests](../../../tests/workshop-quantity-balance.test.ts)

All 1,204 unit tests, TypeScript and targeted ESLint passed. The local evaluations used zero provider calls. Earlier workshop controls reproduced their recorded replies. The owner-keyed assessment is pending and Vercel remains on hold. [Development criteria](./probes.json) · [Baseline replies](./consumer-investigation-routing-v144.json) · [Updated replies](./consumer-investigation-routing-v145.json)
