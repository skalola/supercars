# Sprint 5 · Combined owner and commercial acceptance

**Release decision: hold production.** The partner sandbox is ready for a supervised rehearsal using the documented synthetic catalog. Diagnostic coverage still falls short of the project's ASE objective. The fixed internal A1–A8 assessment remained at 14 correct, 24 unanswered and zero incorrect selections out of 38. It is a development benchmark. No official ASE or live-customer assessment occurred.

## First attempts and replays

Expected outcomes and prompts were saved before the corresponding run. Owner conversations ran through the guest interface in local Chrome at 390 px and 1280 px. Every reply matched across those viewports. Shop and supplier cases used authenticated HTTP and separate tenant credentials against local PostgreSQL. The retailer used synthetic data with a local live-mode credential. No external LLM participated.

| Cases | First attempt | After corrections |
| --- | --- | --- |
| Six owner conversations | 3/6 | 6/6 on replay |
| Five shop engineering inquiries | 4/5 | 5/5 on replay |
| Three supplier fitment inquiries through two endpoints | 3/3 | 3/3 on replay |
| Six additional owner and shop inquiries | 4/6 on the revised build | Reserved as first-attempt evidence |
| Two fresh retailer inquiries | 2/2 on the revised build | Retry verified separately |

The initial misses were a click-only start report, an idle-quality answer followed by a seat-vibration observation, an owner who could not see what the dashboard lights did, and a voltage reading across a resistor expressed in everyday units. The revisions keep the original owner report and use the existing electrical calculation. Both urgent owner cases received immediate guidance on the first attempt.

The two remaining misses point to a shared weakness in recognizing equivalent observations across different wording.

| Inquiry | Observed result | Expected next step |
| --- | --- | --- |
| “All I hear is a click” followed by headlights that stayed bright | Generic mechanic handoff | Carry the reported click and lights into a starting-circuit check. The failed component remains unknown. |
| A shop measured 200 mV across a ground strap at 4 A under load | Abstention | Associate voltage and current with that same strap and return 0.05 Ω for that operating point. |

## Fitment and accounting

Both supplier APIs returned the same synthetic evidence for the supported F430 year, conditional fitment for an unspecified year, and insufficient information for a different year. The revised run recorded eight shop request units and six supplier units. All eight shop replies reported zero provider calls.

The retailer confirmed the synthetic 488 cabin-filter application with its catalog evidence and priced a pair of front rotors at USD 600. Replaying the filter inquiry returned the original run and used zero additional units. Five prior regression turns plus two fresh turns reconciled to seven unique settlements, seven request units and seven deterministic units on the shadow statement. Reported input and output tokens were both zero. Production invoicing and real-catalog fitment remain unverified.

## Release criteria still open

Extract observations by role and operating condition across everyday phrasing, including the component, measurement points, units and supplied history. Verify the change on fresh language selected before execution and cases with insufficient or conflicting evidence. Preserve the two misses above for regression. Continue the A1–A8 knowledge and retrieval work against the 24 unanswered items. A release decision also needs mechanic review by the project owner and pilot acceptance on authorized customer data.

The [initial cases](../examples/mechanic-training/combined-acceptance-v1.json), [additional cases](../examples/mechanic-training/combined-transfer-v1.json), [retailer manifest](../examples/parts-pilot/combined-retailer-v1.json), and [recorded replies and usage](mechanic-foundation-sprint-5-results.json) retain the evidence for review. The result file includes the edition hashes and excludes credentials.
