# Sprint 2 · Shared engineering calculations

The owner and service-shop profiles share calculations for voltage, current and resistance in a single resistive path, shaft speeds and event rates, ideal hydraulic piston force, linear damping, and the difference between commanded and measured position. The Assistant uses values supplied in the inquiry. Vehicle-specific limits and component replacement decisions require additional evidence.

An owner who supplies 12 V across a 3 Ω heater gets 4 A. If they then identify the same load, confirm the voltage is unchanged, and report 6 Ω, the Assistant updates its answer to 2 A. For an open ground, the circuit topology matters. Opening the only return gives zero ideal steady current. If a second return exists, the readings alone cannot establish how much current flows. The runtime uses local arithmetic for these answers.

## Recorded results

| Evaluation | Starting result | Sprint 2 result |
| --- | --- | --- |
| Fixed internal A1–A8 assessment, 38 questions | 9 correct, 29 unanswered | 14 correct, 24 unanswered, 0 incorrect |
| Eight developer-written transfer inquiries | 0 met expectations | 7 on the first replay, 8 after clarifying the alternate-return case |
| Six previous supplied-evidence inquiries | 5 met expectations | All six replies reproduced, including the outstanding ECU snapshot miss |

The five newly scored tasks cover damping, hydraulic force, loaded voltage drop, an open return, and heater current. Two further replies give quantities in explicit units that the strict scorer did not select. A rotating event rate is expressed in events per minute and position disagreement in percentage points. The recorded score uses the original edition and scoring.

All eight final transfer answers were checked through both owner and service-shop reasoning entry points. These are development cases used during implementation. They do not provide an independent proficiency estimate. Natural language coverage is bounded. Multiple loads, transient measurements, unknown return paths, and a missing pulse-to-revolution relationship require additional information. Source-method gaps identified in Sprint 1 include signed total toe, runout direction and raw rotor thickness variation.

The next sprint applies this foundation to owner symptom-first diagnosis and follow-up observations. Commercial integration verification and combined release evaluation remain ahead.

[Fixed assessment](../examples/mechanic-training/ase-development-v1.json) · [Transfer inquiries and expected outcomes](../examples/mechanic-training/engineering-relations-transfer-v1.json) · [Regression tests](../tests/mechanic-engineering-relations.test.ts)
