# Owner start observations and shop circuit measurements

The two previously missed Sprint 5 cases now pass. In the mobile owner interface, “All I hear is a click” followed by lights that stayed bright leads to testing the starting circuit under load. The reply asks the technician to verify whether the starter turns the engine. In the authenticated shop sandbox, 200 mV across a ground strap at 4 A yields **0.05 Ω** for that operating point. Asking for the resistance of the positive cable using those same measurements returns an abstention. Each shop submission consumes one request unit and makes zero provider calls.

## What changed

The owner investigation distinguishes a reported sound from observed engine rotation. A light observation made before the attempt or on a previous day cannot establish the supply condition during the attempt. A report of lights going dark during a failed start can guide a loaded electrical check even when engine motion is unknown.

The engineering calculation retains the measured path, scales each unit, and checks which quantity the partner requested. The same calculation accepts a measured voltage across a path at a stated current or a component described as dropping voltage while carrying current. Mixed paths, mismatched operating conditions and a zero current denominator cannot establish resistance.

## Verification

| Development evaluation | First attempt | Final replay |
| --- | --- | --- |
| Ten owner and shop cases recorded before implementation | 6/10 | 10/10 |
| Six additional cases recorded after the first changes | 5/6 | 6/6 |
| Six prior Sprint 5 transfer inquiries | 4/6 in Sprint 5 | 6/6 |
| Fixed internal A1–A8 assessment | 14 correct, 24 unanswered, zero incorrect | Same outcomes for all 38 items |

On the additional case that initially failed, the owner reported a failed start and losing the headlights while pressing the button. The assistant gave a generic handoff. The corrected response uses that timed loss of power to prioritize battery and cable testing. These scores measure developer-written cases, including replays after correction. They provide no independent estimate of exam or customer performance.

[Evaluation inputs and recorded replies](../examples/mechanic-training/start-and-loaded-path-review-v1.json) · [Original Sprint 5 results](mechanic-foundation-sprint-5.md)

Production remains on hold. The next shared engineering gap is applying a supplied difference to a limit or adjustment, including joint operating angles and gearbox shim thickness. At that checkpoint both inquiries received generic replies. The two endpoint-voltage items already return the expected 0.8 V and 0.7 V in prose. The strict scorer records them as unanswered.

## Follow-up on mechanical adjustments and voltage scoring

The shared owner and shop calculation now compares two reported joint operating angles against a supplied maximum. On the fixed development inquiry, 4.2° and 2.7° differ by 1.5°, which exceeds the stated 1° limit. The shim calculation uses the measured clearance, target and signed response to a stated shim change. For the supplied one-to-one gearbox design, going from 0.28 mm to 0.13 mm requires adding 0.15 mm. The regression cases also exercise reversed response, a non-unit ratio, equal-to-limit measurements, and missing or inconsistent inputs.

The same 38-item edition moved from 14 to 17 correct. The two mechanical inquiries and the alternator-output segment inquiry account for all three gains. On the cranking-voltage inquiry the assistant calculated 0.8 V and asked whether both readings were captured together. The evaluation now records that qualified arithmetic separately. It remains among the 21 unanswered items. There were zero incorrect selections. These are development results on known questions. The final local run passed 986 unit tests, 14 mock-provider integration tests, 152 browser and API tests, and the production-mode build. The browser suite used dedicated loopback PostgreSQL fixtures.

Two of the unanswered inquiries still receive a generic follow-up for a list of measured values. A rotor inquiry needs the difference between the largest and smallest readings. A wheel-speed inquiry needs the position of a discrepant signal while all four wheels are observed rolling. The next shared capability to test is interpreting a series of readings while preserving position, units and test conditions. The compression inquiry already identifies the lowest reading and provides a useful comparison for that work.
