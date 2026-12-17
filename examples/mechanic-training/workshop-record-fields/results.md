# Cable measurements and A/C recovery sheet fields

Both local agents met the first-reply criteria on all four inquiries from the previous sprint, up from two. The pump note supplied 13 V at the battery and cable losses of 0.3 V and 0.9 V. Each agent explained that 11.8 V reaches the pump if those losses span the complete feed and return paths, and asked about the endpoints. For the recovery sheet, each compared 425 g recovered with 525 g specified, found a 100 g shortfall, and withheld a leak location. [Original criteria](../meter-and-recovery-shorthand/fresh.json) · [Earlier replies](../meter-and-recovery-shorthand/fresh-consumer-investigation-routing-v143.json) · [New replies](./previous-replay-consumer-investigation-routing-v144.json)

| First-reply result per agent | v143 | v144 |
|---|---:|---:|
| Previous sprint's four inquiries | 2/4 | 4/4 |
| Development probes specified before this change | 0/4 | 4/4 |
| Additional inquiries written after implementation | — | 2/4 |
| Reworded eight-domain workshop form | 2/8 | 2/8 |
| Familiar workshop controls | 8/8 | 8/8 |
| Familiar multiple-choice form | 36/38 | 36/38 |

Labeled records can present readings in different orders and units. Electrical readings carry a distinction between named endpoints and a cable-side label with unknown endpoints. A same-conversation clarification can confirm those paths or establish that only a connector was measured. The A/C comparison keeps specification, recovered vehicle mass and recovery status separate, including when they share a single line. [Measurement reader](../../../modules/mechanic-intelligence/domain/shop-note-measurements.ts) · [Interpretation](../../../modules/mechanic-intelligence/domain/workshop-quantity-balance.ts) · [Regression tests](../../../tests/workshop-quantity-balance.test.ts)

On the additional check, both agents requested only the unconfirmed ground path in a mixed-endpoint record and withheld an original-charge verdict for an incomplete recovery. Both missed the informal pump note with omitted units and the conversational A/C account that referred back to the recovered mass as “everything that was in it.” The owner assistant fell back to generic questions and the partner abstained. These examples were scored on their first replies without subsequent tuning. [Additional criteria](./fresh.json) · [Additional replies](./fresh-consumer-investigation-routing-v144.json)

All 1,202 local tests, TypeScript and targeted ESLint passed. Both agent paths used zero provider calls in these evaluations. The owner-keyed blind assessment remains pending, and Vercel remains on hold. [Development criteria](./probes.json) · [Baseline](./consumer-investigation-routing-v143.json) · [Final development replies](./consumer-investigation-routing-v144.json)
