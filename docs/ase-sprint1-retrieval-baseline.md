# Sprint 1 · Diagnostic retrieval and reasoning baseline

December 4, 2026 · SupercarDash development revision `ef6f738` · consumer routing v53 · 10 newly authored diagnostic inquiries.

The current local consumer replay answered one of five loaded-circuit inquiries and zero of five command/feedback inquiries to the frozen criteria. A separate on-device experiment improved from four grounded answers without chapter evidence to five with automatic selection and six with reviewer-selected evidence. Both retrieval and application matter. Supplying the intended passage sometimes produced the expected conclusion plus an invented observation.

## Method

The five electrical and five feedback inquiries include an unsupported factory limit, two two-turn exchanges, calculations, physical observations and ambiguous signal origins. The inquiries, expected conclusions and gold passage keys were frozen before execution. Four additional inquiries are reserved unexecuted for the next change. These are small authored development samples, with no independent technician scoring yet.

The product replay uses the consumer investigation, inquiry splitting, history and code lookup. Its passing grade concerns the last answer and every material part of the requested conclusion. The signed-in server selection check was evaluated separately. Three cases were eligible for optional Groq assistance (E2, E4, F4). No hosted completion was run; their results below are the deterministic answers. For E2, an exhaustive offline replay of all 1,446 accepted system/next-action proposals in the current server renderer returned zero answers containing 0.67 V or 670 mV. The current optional provider contract lets the model choose systems and next action. It has no field for returning a measured quantity directly.

The commercial MECHANIC application service was exercised with the structured symptoms and its sandbox repository. All ten returned BENCHMARK_GATE_NOT_MET before repository evaluation. This is a product gate outcome, excluded from diagnostic scoring. The local application service tests did not exercise HTTP, authentication, production data, or entitlement enforcement.

For the evidence comparison, one read-only local PostgreSQL query took a snapshot of the eight active, internal-review claims from the two registered chapter revisions. The experimental selector ranked all eight using inverse-document-frequency-weighted word overlap and chose the top passage with positive overlap. It had no topic, task label, case key or expected answer. The reviewer-supplied arm used the preselected passage, or no passage when the source lacked the requested factory specification. This selector is a lab comparison. The existing electrical lab selector was also logged and selected a claim for only E1 and E5. The existing feedback chapter lookup requires a known task ID.

All three model arms used the same on-device Apple SystemLanguageModel, greedy decoding, shuffled execution, a fresh session per answer, the same prompt, and the same inquiry turns. No answer choices or grading keys entered inference. This isolates the change in supplied text inside one model. The product and experimental arms use different answer generators; the difference between their totals cannot be attributed solely to retrieval. The local model is neither the deployed Groq model nor a free ChatGPT comparison.

## Results

A **conclusion pass** meets the question-specific criterion. A **grounded pass** also avoids introducing a material observation absent from the inquiry. A targeted inspection along the correctly identified electrical path counted on E5, although a sectional voltage-drop test would have been more useful. E2 received credit for the correct endpoints and voltage without treating the added motor inspection suggestion as a confirmed fault.

| Path | Electrical grounded / 5 | Feedback grounded / 5 | Conclusion / 10 | Grounded / 10 | Median local latency | Input / output text tokens |
|---|---:|---:|---:|---:|---:|---:|
| Consumer deterministic replay | 1 | 0 | 1 | 1 | 2.5 ms | 0 / 0 |
| On-device, no passage | 2 | 2 | 4 | 4 | 954 ms | 1,023 / 586 |
| On-device, automatic passage | 3 | 2 | 7 | 5 | 983 ms | 1,716 / 627 |
| On-device, reviewer-supplied passage | 3 | 3 | 8 | 6 | 886 ms | 1,637 / 593 |

Latency is local elapsed time for the consumer replay or model call, excluding database snapshot preparation, HTTP and user-interface overhead. External provider fees were $0. Of nine cases with a gold passage, the selector retrieved seven. It also supplied an adjacent passage on the tenth case even though no source provided the requested OEM limit. Retrieval here measures exact passage agreement; a different passage can still help with a particular question.

| Case | Consumer behavior | What the paired model experiment established |
|---|---|---|
| E1 · Unplugged blower capacity | Correctly said voltage alone cannot prove current capacity and requested a loaded test; also redundantly asked whether the blower was connected. | Both evidence arms supplied the correct card, yet confidently concluded the disconnected circuit could carry the current. Application failed. |
| E2 · Loaded rear-wiper feed drop | Battery triage asked for measurements already supplied. | Every arm obtained 0.67 V and named the endpoints. The automatic passage differed from the gold one. The oracle produced no incremental gain on this item. |
| E3 · Powered washer-circuit resistance test | Generic follow-up. | No-passage answer called for disconnection but omitted verification. Both evidence arms specified verifying zero potential before repeating the resistance measurement. |
| E4 · Unidentified seat-ventilation ground limit | Generic follow-up. | The no-passage and reviewer arms invented a 0.2 V factory maximum. An adjacent automatically selected passage avoided the number but answered about controller supply instead. An evidence search miss is insufficient protection against an invented limit. |
| E5 · Blower ground exceeds limit, feed passes | Repeated both path tests despite the reported results. | All three model arms selected the return path, with limited detail about localizing the excess drop. |
| F1 · Two displays of the same flap sensor | Generic follow-up. | Without the passage the model accepted both displays as proof of closure. Both evidence arms recognized the shared sensor and requested independent physical verification. |
| F2 · Runner requested open, physically stayed closed | Generic follow-up. | All arms recognized the mismatch without conclusively blaming the motor. Both evidence arms additionally asserted a controller-output mismatch even though drive output was never measured. |
| F3 · Shutter position sampled once after a step | Generic follow-up. | Automatic retrieval selected general signal roles. Only the timing passage produced the requested synchronized command/position trace over a suitable interval. |
| F4 · Idle effort rises after compressor load | Generic follow-up. | All arms recognized compensation at the unchanged speed target. No incremental evidence benefit observed here. |
| F5 · Follow-up confirms flap reached open stop | Referred the user to a mechanic despite the new physical observation. | Both evidence arms correctly recognized movement and the missing factory time, but supplied an unreported closed starting position. The no-passage answer incorrectly asserted the timing met factory limits. |

## Next engineering change

1. Add two shared checks before rendering a conclusion: a disconnected voltage reading cannot establish loaded capacity, and a factory limit requires an applicable specification. Return the measurement that is supported and name any missing evidence.
2. Retrieve by the decision being asked. Timing inquiries need temporal evidence; independent-verification inquiries need provenance. If the question asks for an OEM limit, identify the absence of an applicable source before presenting a number.
3. Carry each observation's origin, test conditions and turn into the answer. Keep commands, drive signals, sensed position and independent movement distinct. Require support for claims about initial state or controller output.
4. Exercise the reserved inquiries on the changed normal assistant path and preserve this edition as a regression. The ten items have now been inspected and should not serve as the next unseen evaluation.

Verification: 30 model receipts completed without errors; frozen input checksums matched; all 918 unit tests passed. The fixed A1–A8 development baseline remained 4 correct and 34 unanswered. No product behavior, database rows or production deployments changed.
