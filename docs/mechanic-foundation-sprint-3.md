# Sprint 3 · Owner diagnosis from symptoms

The owner assistant can use a short reply to a specific question about a start attempt, dashboard lights, idle quality, or when a noise occurs. It retains the original messages for conversation history and checkpoint replay. The same local investigation runs for guest and signed-in owner conversations. These exchanges require no VIN, scanner, provider request, or new database lookup.

## Development observations

On the starting version, “Just one click” lost the starting investigation, and “They went dark” repeated a question about lights. A cold-start timing answer lost the original sound. Answers about steady and uneven engine sound produced the same inspection advice. Safety escalation already worked.

| Owner observations | Verified behavior |
| --- | --- |
| Engine will not start, one click, lights stayed bright | Directs the shop to check the starting circuit |
| Clicks, then lights went dark | Calls for testing the battery and cable paths under starting load |
| Engine turns over during a reported no-start | Reuses the existing cranking investigation |
| Idle shake with steady versus uneven engine sound | Distinguishes transmitted vibration from a running-quality check |
| Rattle at cold start, then fades or continues through warm-up | Uses the reported duration to describe when the shop should inspect |
| Owner did not notice the lights | Keeps the observation unknown and concludes with a practical next step |
| New report of smoke under the hood or a brake pedal going to the floor | Gives the immediate safety response |

The eight original local walkthroughs now reach the expected response. The safety walkthrough passed at baseline. Both engineering profiles retain all eight Sprint 2 transfer answers. The fixed internal assessment remains 14 correct, 24 unanswered and zero incorrect out of 38. These developer-written checks exercise conversation behavior. They do not establish ASE readiness or validate diagnoses on customer vehicles.

The next sprint covers the B2B integration. Combined owner and commercial verification is the final planned sprint before a release decision.

[Owner regression cases](../tests/mechanic-owner-observations.test.ts) · [Mobile conversation tests](../tests/e2e/mechanic-assistant.spec.ts)
