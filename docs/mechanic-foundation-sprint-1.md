# Shared diagnostic foundation · Sprint 1

The v68 deterministic consumer replay reproduced all 34 unanswered questions. Six of those replies already stated the mechanical conclusion. Two of the six, starter feed and alternator output, had improved since the earlier audit. The remaining 28 needed better routing, knowledge or application.

## Trace of all 34 original misses

Each row records the applicable knowledge or supplied fact, the original reply and every source visible in it, the first observable blocker, and the new result. Generic means “Gather one more detail.” A dash means the reply cited no source. The replay uses the ordinary consumer code path with the supplied question. It has no database chapter retrieval or provider call. Classifications use the observed output and code inspection. They do not infer private model reasoning.

| Task | Relevant fact or relationship | v68 reply and sources | Blocker | v69 result |
|---|---|---|---|---|
| A1.A.9 | Compression outlier → third reading | Reading 3 is lowest · Mitsubishi cylinder test reference | Answer format | Same reply |
| A1.D.1 | [Cold idle versus specified hot oil at 2,000 rpm → obtain the hot reading at that speed](../modules/mechanic-intelligence/domain/lubrication-network-evidence.ts) | Generic · — | Operating conditions not matched | Same reply |
| A1.E.5 | [Controller at 8.6 V versus 11.2 V at the posts while cranking → localize supply or return loss](../modules/mechanic-intelligence/domain/electrical-circuit-evidence.ts) | Confirm how the battery voltage was measured · DENSO starter troubleshooting | Battery triage instead of controller path | Same reply |
| A2.B.12 | Fluid checked at 62 °C against 35–45 °C → repeat in the window | Repeat the level check in the specified temperature window · Toyota service reference | Answer format | Same reply |
| A2.C.20 | Clutch clearance 1.05 mm against 0.95 mm maximum → 0.10 mm high | Clutch pack clearance is 0.1 mm above the maximum · Sonnax service reference | Answer format | Same reply |
| A3.B.12 | End float 0.28 mm, target 0.13 mm → add 0.15 mm of shim | Generic · — | No signed shim calculation | Same reply |
| A3.C.12 | [One event per carrier turn at a 3.8 pinion-to-carrier ratio → 500 events/min](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Generic · — | No gear ratio and event-rate calculation | Same reply |
| A3.D.6 | Joint angles 4.2° and 2.7° → difference 1.5° | Generic · — | No joint-angle difference calculation | Same reply |
| A3.E.7 | [Backlash 0.21 mm against 0.12–0.18 mm → above range](../modules/mechanic-intelligence/domain/cam-drive-evidence.ts) | Generic · — | No supplied-range comparison | Correct comparison in prose |
| A3.F.12 | [Equal distance, no slip, 2.02 m/front turn and 2.00 m/rear turn → rear makes more turns](../modules/mechanic-intelligence/domain/drum-four-wheel-drive-evidence.ts) | Generic · — | No distance-per-turn comparison | Same reply |
| A4.A.11 | [Hydraulic flow 5.5 against 7 L/min minimum → short by 1.5 L/min](../modules/mechanic-intelligence/domain/steering-suspension-evidence.ts) | Generic · — | No supplied-minimum comparison | Scored correct |
| A4.B.12 | [Linear damper at fixed coefficient, double piston speed → double damping force](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Generic · — | No proportional-force inference | Same reply |
| A4.C.7 | [Signed left and right toe of +0.12° and −0.04° → total 0.08° toe-in](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Steering and suspension · Michelin handling and vibration guide | Missing signed axle toe convention | Same reply |
| A4.D.6 | [Indicator motion toward/away from the axle centerline → radial runout](../modules/mechanic-intelligence/domain/wheel-tire-evidence.ts) | Generic · — | Missing axis-to-runout relationship | Same reply |
| A5.A.17 | [Pressure difference 2 N/mm² on 200 mm² → 400 N](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Generic · — | No pressure × area calculation | Same reply |
| A5.B.3 | [Drum diameter 230.4 mm versus marked maximum 230.0 → exceeds the limit](../modules/mechanic-intelligence/domain/drum-four-wheel-drive-evidence.ts) | Generic · — | No supplied-maximum comparison | Correct comparison in prose |
| A5.C.8 | [Four same-radius thickness readings → thickness variation 25.06 − 25.02 = 0.04 mm](../modules/mechanic-intelligence/domain/mechanic-100-seed.ts) | Generic · — | Missing raw thickness measurement method | Same reply |
| A5.D.7 | [Wheel speeds 48, 48, 0, 48 with all wheels rolling → confirm the third signal](../modules/mechanic-intelligence/domain/brake-guidance.ts) | Generic · — | No ordered channel interpretation | Same reply |
| A6.A.3 | [20 A through 0.03 Ω → 0.6 V drop](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Confirm how the battery voltage was measured · DENSO starter troubleshooting | Numeric choices influence battery triage | Same reply |
| A6.B.11 | [Battery post 10.9 V and starter feed stud 10.1 V on a common reference → 0.8 V](../examples/engineering-chapters/basic-motor-control-meters.json) | Compare the feed-path endpoints · Fluke automotive voltage-drop diagnosis | Answer format | Same reply |
| A6.C.6 | [Alternator stud versus positive battery post under load → that segment accounts for the stated 0.7 V](../examples/engineering-chapters/basic-motor-control-meters.json) | Compare the output-path endpoints · Fluke automotive voltage-drop diagnosis | Answer format | Same reply |
| A6.D.3 | [Lamp has a supply but its only return is open → zero ideal steady current](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Generic · — | No open-return topology conclusion | Same reply |
| A6.E.6 | [12 V across a modeled 4 Ω heater → 3 A](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Generic · — | No resistive current calculation | Same reply |
| A7.A.2 | Center outlet 16 °C against a supplied upper bound of 12 °C → 4 °C high | Generic · — | No supplied-range comparison | Scored correct |
| A7.B.9 | [Air goes from 26 °C to 34 °C across the condenser → the air gained heat in the teaching case](../modules/mechanic-intelligence/domain/hvac-evidence.ts) | Generic · — | No air-side comparison | Same reply |
| A7.C.19 | [Blend door requested at 80%, independently seen at 20% → observed position differs from request](../examples/engineering-chapters/model-process-control-feedback.json) | Generic · — | No measured versus requested position comparison | Same reply |
| A8.A.8 | Similar relative compression peaks → relative uniformity under this test | Compare the cylinders’ relative cranking effort · GM cylinder test reference | Answer format | Same reply |
| A8.B.5 | [Coil moved, reproduced misfire remains on cylinder four → it stayed at the original cylinder](../modules/mechanic-intelligence/domain/engine-combustion-evidence.ts) | Generic · — | Swap conclusion inaccessible from this phrasing | Same reply |
| A8.C.2 | Given convention says positive correction adds fuel, observed +15% → adding fuel | Generic · — | No application of supplied sign convention | Same reply |
| A8.D1.2 | [Crankcase flow 6 against a minimum of 10 L/min → 4 L/min short](../modules/mechanic-intelligence/domain/consumer-guidance.ts) | What happened when you tried to start it? · — | Starting triage intercepted crankcase flow | Scored correct |
| A8.D2.2 | [EGR request 40%, verified feedback 10% → 30 percentage points apart](../examples/engineering-chapters/model-process-control-feedback.json) | Exhaust, EVAP, and emissions · ASE automobile systems and task guide | Generic emissions overview | Same reply |
| A8.D3.4 | [Supported catalyst monitor incomplete after reset → the monitor has yet to finish](../modules/mechanic-intelligence/domain/engineering-assertions.ts) | Generic · — | Readiness interpretation required a code context | Scored correct |
| A8.D4.3 | [Isolated valve specified closed when unpowered still passes flow → failed the stated seal check](../modules/mechanic-intelligence/domain/exhaust-emissions-evidence.ts) | Generic · — | Isolated valve relationship inaccessible | Same reply |
| A8.E.1 | [Record of conditions when the fault was detected → freeze-frame data](../modules/mechanic-intelligence/domain/diagnostic-code-reference.ts) | Generic · — | Definition nested in fault-code guidance | Scored correct |

## Verification

The strict score rose from 4 to 9 of 38. The final run had 29 unanswered and zero wrong selections. The scorer, answer options and question edition stayed fixed. Backlash and drum diameter now receive correct comparisons in prose and still score as unanswered. The comparison uses the inquiry’s stated criterion and reading. It supplies no vehicle-specific specification or repair authorization.

The shared comparison handles five quantities, with matching units, a single explicit criterion and identifiable measurement conditions. OBD record explanations reuse descriptions shared with fault-code guidance. Public references support the readiness and freeze-frame explanations. The change adds no document ingestion or runtime database requests. [EPA OBD overview](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100KPTW.TXT) · [EPA readiness guidance](https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P1002KRN.TXT)

The [six transfer inquiries](../examples/mechanic-training/supplied-evidence-transfer-v1.json) scored 0/6 on v68 and 4/6 on the first v69 replay. The mismatched-load case led to a targeted clarification, giving 5/6 on the subsequent replay. A conversational question about the snapshot saved by an ECU still drew a generic follow-up. These developer-written cases do not establish independent exam readiness or validate a customer integration.

The next shared work is binding measurements to roles for differences, ratios, proportionality and electrical topology. Three source-method gaps remain: signed total toe, runout direction, and raw rotor thickness variation.

Reproduce the fixed assessment from the repository root with `node --import tsx scripts/mechanic-model-lab.ts ase-development-baseline examples/mechanic-training/ase-development-v1.json`.
