# Form 7 workshop diagnostic assessment

The owner assistant and partner engineering API both interpreted a stationary, engine-speed-related noise and a steering pull that reversed after a front-wheel exchange. On the eight-question development form, the owner improved from 4 to 6 correct and the shop from 4 to 5. The release threshold is 8 correct per audience on fresh questions.

| Form 7 first answers | Owner | Shop |
| --- | ---: | ---: |
| Prior application, normal | 4/8 | 4/8 |
| Prior application, reference supplied | 4/8 | 4/8 |
| Updated application, normal | 6/8 | 5/8 |
| Updated application, reference supplied | 6/8 | 6/8 |

On the previous transfer form, both agents improved from 6/8 to 8/8 on replay. Each also scored 8/8 on that form with the reference supplied. On Form 7, normal-mode inference calls fell from six to four per audience.

The candidate passed 1,006 unit tests in a clean checkout, 1,257 in the working checkout, TypeScript, the production-mode build and three Chromium regressions covering manual transaxle noise, wheel inquiries, and signed fuel correction. All application evaluations ran locally.

## What changed

The shared services now use an observed engine-speed relationship at a standstill to narrow the possible rotating sources. A shop can localize the sound under the same conditions before selecting a part. The wheel comparison also accepts a reported reversal or unchanged direction without inventing a left or right reading. Its existing checks still govern a one-way move, road slope, other adjustments, and the timing of the exchange. Both improvements ran without model calls on the two tested questions.

## Remaining errors

- **A6 electrical.** Asked for load power, the shop returned resistance in normal mode. The owner and the reference-assisted shop answered in watts. Add validation that the selected operation produces the requested physical quantity.
- **A7 HVAC.** The owner returned generic guidance and the shop abstained on a fan commanded on with no observed movement. Both recorded an invalid provider output. Existing fan evidence already describes checking loaded supply, ground, control and actual response. Test whether the shared planner can select the applicable check and identify missing equipment details.
- **A8 engine performance.** Both agents subtracted two fuel-correction readings when asked what the pattern meant. Existing mixture evidence describes idle-biased correction and independent leak checks. Require the response to address the diagnostic question and identify the conditions needed to interpret the readings.

## Assessment boundary

Codex authored one original question per A1–A8 domain and graded the first reply against criteria fixed before editing the application. The same questions ran on the prior and updated builds with and without an inline reference. The local on-device inference transport exercised the signed-in owner interface and authenticated shop endpoint. Repeated arms measure application behavior on the same eight questions. Independent blind A1–A8 performance and hosted inference remain unverified.

The [question and key commitments](commitment.json) identify the private inputs. The [aggregate receipts](summary.json) record application revisions, build and knowledge fingerprints, provider calls, errors, timing and scores. Use the local Form 7 assessment directories with `scripts/mechanic-transfer/score-application-form.mjs` to verify the grading.
