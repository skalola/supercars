# ASE foundation sprint 8 · Can both agents use familiar principles in new workshop language?

Neither local assistant selected an answer on the eight fresh, fully specified problems. Neither asked for the decisive missing observation on the eight companion problems. Both still selected 36 correct answers on the familiar 38-question development form. The contrast matters most where changing only the terminology restores a correct answer.

| Local assessment | Owner assistant | Partner engineering API |
|---|---:|---:|
| Familiar form, correct choices | 36/38 | 36/38 |
| Fresh workshop decisions, correct choices | 0/8 | 0/8 |
| Fresh workshop decisions, wrong choices | 0/8 | 0/8 |
| Missing evidence, targeted follow-up | 0/8 | 0/8 |
| Complete cases with the relevant principle supplied, correct choices | 0/8 | 0/8 |
| Bearing case restated in supported shop terminology, correct choice | 1/1 | 1/1 |

## Assessment conditions

The original questions use synthetic measurements. There is one complete question and one open-ended missing-evidence question in each A1–A8 domain. All 16 stems differ from those on the development form. The evaluator established the keys, scoring terms and source references before inspecting any replies. A chart in the HVAC question is supplied exercise data. No manufacturer specification is inferred from it. The form is locally authored and graded. The eight-item [owner review form](./ase-owner-blind-form-1.md) is separate and has been reserved for a mechanic's independent key before the assistants see it.

Each probe starts a fresh conversation. The assistants receive the question and, for decisions, the listed choices. Only the comparison arm adds a source-backed principle, without the answer. The grader runs outside both application paths. It counts explicit selections separately from questions that identify the missing input. The latter check uses prespecified word groups. Reading the full replies confirmed that no equivalent calculation or decisive follow-up was missed in this run. A generic abstention earned no clarification credit. The partner returned its generic abstention on all 16 initial prompts. The owner supplied system-level guidance on some and asked about starting, idling or driving on seven of the eight incomplete cases.

## What the responses show

| Domain | Tested decision | Observation missing in the companion question |
|---|---|---|
| A1 Engine repair | Derive diametral oil clearance from the installed bore and matching journal | Journal outside diameter |
| A2 Automatic transmission | Use turbine and output speeds to calculate the actual ratio | Transmission input speed |
| A3 Driveline | Derive the coplanar joint angle from signed slopes | Transmission output inclination and direction |
| A4 Steering and suspension | Combine left and right toe while preserving sign | Right rear individual toe |
| A5 Brakes | Compare the lowest valid thickness to the disc marking | Applicable minimum thickness |
| A6 Electrical | Calculate the loaded drop across specific relay contacts | Switched output voltage relative to the same reference |
| A7 HVAC | Select the chart row for the measured ambient temperature | Ambient temperature |
| A8 Engine performance | Compare misfire counts over equal exposures | Revolutions in the second window |

On A1 the owner gave the correct physical relationship, then asked for both diameters already present. On both paths, rephrasing the same measurements as bearing ID and journal diameter produced choice B, 0.050 mm. This confirms a failure to connect ordinary wording to an existing calculation. On A6 the owner identified a loaded-circuit principle, then asked whether the blower was connected and where the probes were placed. The prompt already gave those facts. On the other subjects a failed decision, even after supplying a principle, does not isolate the cause to missing knowledge, retrieval, measurement interpretation or option selection. No retrieval trace was collected.

## Next development priority

Normalize workshop observations once for both agents. Begin with the verified bearing failure. Retain the measured object, property, units, reference point and operating condition, along with the words that support each. Hand validated observations to the existing calculation. When an input is absent, ask for that input alone. Verify transfer with different components and phrasing, repeated values, swapped roles and conflicting measurements. Keep the questions and keys in this sprint out of the runtime catalog. For other misses, capture the evidence retrieved, operands accepted and calculation selected before deciding whether to acquire more content.

## Reproduce the local result

Run `node --import tsx scripts/ase-transfer-audit.ts` for the new evaluation and `node --import tsx scripts/ase-choice-audit.ts` for the familiar form. The evaluated revision was `consumer-investigation-routing-v102`. The harness checks the edition hashes at startup. A repeat run produced byte-identical output. These runs exercised the local owner conversation logic and the partner engineering service. Live provider behavior, the production HTTP paths and performance on an ASE exam remain unmeasured by this assessment.

[Questions](../examples/mechanic-training/ase-transfer-form-v1.json) · [Answer key, missing-evidence criteria and primary sources](../examples/mechanic-training/ase-transfer-rubric-v1.json) · [First-run replies and grades](../examples/mechanic-training/ase-transfer-results-v102.json)
