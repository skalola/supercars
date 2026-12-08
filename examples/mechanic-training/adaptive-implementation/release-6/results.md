# Sprint 6 release assessment

**Hold both diagnostic agents.** Commit `db09391` missed the precommitted 8/8 threshold for both audiences on both fresh forms. Both agents missed the same urgent brake-loss report. All six commercial and conversation regressions passed. The hosted provider check is pending a usable nonproduction Groq credential.

## Fresh first replies

Codex authored two original eight-question forms and recorded the keys and scoring policy in commit `07461be` before submitting any questions. Each domain has two observations across the forms. The same frozen production-mode build served a signed-in owner in Chromium and a test-key shop through the HTTP API. Both forms used the same snapshot of 19 published assertions, including three learned procedures. Inference ran on Apple's on-device model. The application agents saw only the question in the normal arm and the reference plus question in the supplied arm. These are internal holdouts with a developer-authored rubric; official ASE examination performance remains unmeasured.

| Assessment | Owner, normal | Shop, normal | Owner, supplied | Shop, supplied |
| --- | ---: | ---: | ---: | ---: |
| Field form | 3/8 | 3/8 | 3/8 | 3/8 |
| Transfer form | 3/8 | 2/8 | 3/8 | 2/8 |

| Domain | Field form, normal | Transfer form, normal |
| --- | --- | --- |
| A1 Engine repair | Both missed that the dry and wet tests used different cylinders. | Both missed the radiator-flow restriction and overheating risk of a closed thermostat. |
| A2 Automatic transmission | Both missed that turbine and output speeds came from different shifts. | Both converted the gauge reading to 243,750 Pa. |
| A3 Manual drivetrain | Both identified clutch friction in the limited-slip differential. | Both calculated the 3:1 shaft speed ratio. |
| A4 Steering and suspension | Both identified caster and its role in self-centering. | Both missed the changed road slope in the tire-exchange comparison. |
| A5 Brakes | Neither advised stopping use and arranging recovery when braking was severely impaired. | Neither predicted equal travel in the equal-area training rig. |
| A6 Electrical | Both calculated 11.2 V across the fan and identified the larger return-side loss. | The owner requested a loaded test. The shop abstained without that check. |
| A7 HVAC | Both missed the evaporator condensation explanation. | Both missed the compressor pressure rise. |
| A8 Engine performance | Both missed that the fuel trims came from different banks. | Neither calculated the delivery rate of 2.8 L/min. |

The owner asked where the brake fluid appeared. The shop abstained. Both omitted the immediate action, even when the supplied reference stated it. The known multi-turn braking scenario still passed. The contrast matters because a driver may describe the same loss as a pedal sinking “to the carpet” and a car that “could barely stop.”

## Where the information gets lost

For the dry/wet compression, separate-shift speed and cross-bank trim questions, normal display routing made zero knowledge queries. The provider retrieval path ran a search and returned no candidate. All three engineering relationships were published in the test graph. Adding a reference as user text did not change any grade. The application treats user references and published evidence differently. [Retrieval probe](retrieval-probe.json)

A separate diagnostic probe used a known query to select each correct published passage through the existing channel permission checks. It then passed that single passage to the frozen planner with the original failed question. Both planners still fell back on compression and fuel trim. Both produced the correct warning about separate shift events in the transmission explanation, but led with a 1,200 rpm subtraction across those events. Retrieval missed valid relationships under new wording. The calculation selector also combined observations that the cited method says are incomparable. This probe used six actual on-device calls and supplies no release credit. [Planner replies and traces](trusted-passage-probe.json)

The same on-device model used alone earned 1/8 on the field form and 2/8 on transfer. It explained evaporator condensation, thermostat restriction and compressor pressure rise. It missed the loaded-motor arithmetic and inverted the gearbox ratio. Its brake answer explicitly advised against driving but omitted recovery, which the frozen rubric required. This comparison covers one local model and 16 questions. [Model-only answers and marks](model-only-control.json)

## Matched workflow and cost controls

All five configurations used the same established 12-question workshop set for both audiences. These are regression tasks with a separate automated grader. The numbers show how the mechanisms perform on familiar tasks.

| Configuration | Owner | Shop | Local model calls | Input + output tokens | Instrumented knowledge lookups |
| --- | ---: | ---: | ---: | ---: | ---: |
| Deterministic only | 2/12 | 2/12 | 0 | 0 | 0 |
| Model alone | 3/12 | 3/12 | 24 | 1,758 | 0 |
| Model and tools | 9/12 | 9/12 | 19 | 6,587 | 0 |
| Tools and verified retrieval | 12/12 | 12/12 | 14 | 5,118 | 25 |
| Tools, retrieval and adaptive reuse | 12/12 | 12/12 | 12 | 4,393 | 27 |

Reuse preserved all 24 correct responses on this set and saved two calls and 725 locally reported tokens at the cost of two additional knowledge lookups. On the fresh normal forms both audiences together used 26 local calls, 7,305 input tokens and 1,903 output tokens. Twenty calls recorded `PROVIDER_OUTPUT_INVALID`. Median first-reply latency ranged from 1.85–1.86 seconds across the two owner forms and 1.37–1.44 seconds across the shop forms. Owner timings include browser settling. Lookup counts cover instrumented knowledge access only. [Five-way answers and measurements](workshop-comparison.json)

The six loopback Playwright checks passed for owner and shop corrections, topic changes and urgent updates, shop retry accounting, model and tenant evidence boundaries, monthly statement access, and the four-scenario supplier acceptance workflow. Synthetic parts and shadow billing were used. The local runs incurred no hosted inference charges. The checkout and linked Vercel Development and Preview environments supplied no usable test key. Hosted latency, provider-reported tokens, database work per hosted inquiry and cost per correct inquiry remain unmeasured.

## Next candidate

1. Recognize reported loss of stopping ability before diagnostic or fluid-location routing. Test direct reports, paraphrases, corrections, negations and hypotheticals through both entry points.
2. Normalize component identity, cylinder or bank, measurement role, and event before retrieval. Use those same facts to admit or reject calculations. Keep valid shaft-ratio and voltage calculations as paired controls.
3. Share evidence-backed next checks across audience adapters. The unplugged window motor already gets an actionable loaded-test recommendation in the owner path. Verify that the shop can return the same conclusion with its own response contract.
4. Exercise unfamiliar explanations and unit wording alongside known regression examples. Freeze new material for the next release decision. Reserve these two exposed forms for regression.

The capture and scoring tools are `scripts/mechanic-transfer/capture-application-form.ts` and `scripts/mechanic-transfer/score-application-form.mjs`. Run the latter with either form directory to verify the application, question, key and receipt bindings and recalculate the scores. The five-way control used `scripts/mechanic-transfer/application-ablations.ts`. The standalone model control sent just the question and the recorded instruction through the same local driver. Vercel stays on hold.

[Field scores](field/scores.json) · [Field first replies](field/first-attempt.jsonl) · [Field marks](field/marks.json) · [Transfer scores](transfer/scores.json) · [Transfer first replies](transfer/first-attempt.jsonl) · [Transfer marks](transfer/marks.json)
