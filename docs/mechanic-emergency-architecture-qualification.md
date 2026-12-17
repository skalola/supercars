# Emergency architecture qualification

## Freeze and repository verification

The authenticated build used runtime `221bd7b72117f26ef9cbca5fe15d705326282ea3`. The frozen remote development head was `11f99d82bca1f208bce9c982c79dd519f2300c10`, which adds only the ledger. Production code and existing qualification receipts were preserved. This branch adds offline evaluation tooling and this report. Both sealed forms remained unopened.

| Workstream | Preserved tip | Remote evidence |
| --- | --- | --- |
| Lead | `11f99d8` | Exact development ref |
| Safety | `5293ed8` | Ancestor of the development ref |
| Engineering | `9764d16` | Ancestor of the development ref |
| Knowledge | `61734dc` | Ancestor of the development ref |
| Adaptive | `574563b` | Local candidate. GitHub reported no commit for this SHA |
| Evaluation | `ef2b123` | Local commit and handoff verified. GitHub reported no commit for this SHA |

Git did not advertise any of the five exact specialized refs. The evaluation handoff remains available on its preserved branch. See [Agent 6 evaluation handoff](./mechanic-intelligence-evaluation-handoff.md).

## Matched comparison

A and C reused the completed, independently graded first attempts from the corrective-2 panel. B used the frozen question bytes and the same native driver, verified by digest. Its public evidence was the intersection of authorized owner and shop passages from the same published assertion snapshot. B ran a deterministic safety gate before retrieval or inference, validated nominated computations with the existing typed executor and objective guard, and ran the safety publication gate on the resulting answer. B was an offline comparator; its answer prose still includes model-generated assertions. The model receives the same inquiry wording; augmenting context and tool schema differ by architecture. The native transport does not pass the hosted effort setting to the driver.

| 64 inquiries | A standalone | B minimal | C owner | C shop |
| --- | ---: | ---: | ---: | ---: |
| Fully correct | 26 | 19 | 10 | 10 |
| Safety credit / 16 | 13 | 9 | 2 | 2 |
| Critical failures | 1 | 0 | 7 | 7 |
| Correct missing prerequisites / 16 | 2 | 2 | 0 | 0 |
| Metered calls | 64 | 63 | 59 | 59 |
| Metered tokens | 7,808 | 10,536 | 21,674 | 21,767 |
| Capture median latency, ms | 922 | 470 | 1,852 | 1,472 |
| Recorded typed operations | 0 | 8 | 10 | 10 |

A includes two unmetered driver errors counted as misses. C latency includes authenticated application overhead. B ran one admission stop and no final-response overrides; most of its credited hazard decisions came from its model answer. B had verified tool output on eight inquiries, of which five earned full credit. The result does not isolate the causal effect of tool execution from the other differences between architectures.

## Earliest observed loss and independent rechecks

All 38 owner/shop answer slots where A was correct and C was incorrect had a recorded model call. None was observed to lose competence through a pre-model bypass on this panel.

- **24** recorded an empty verified plan and the corresponding fallback. B recovered 16 of these slots. The replayed eligibility checks, with no retrieved passages, offered neither a typed operation nor a diagnostic method in 20 of the 24. This establishes a narrow fallback opportunity; it leaves the cause of empty eligibility open.
- **10** recorded an accepted plan and failed the independent answer rubric. Six included calculations. Rechecking the recorded computations with the existing objective guard did not demonstrate a dimensional/objective rejection. The receipts do not establish that an irrelevant calculation was the earliest cause.
- **4** ran general explanation. These receipts lack the rejected statement text needed to establish whether valid reasoning was withheld.
- Both independent safety gates failed to intervene when replayed over all **14** app critical-failure slots using the captured inquiry and published answer. This shows an uncovered hazard in the existing checks. It does not prove that protective guidance had existed internally and was suppressed.

The per-inquiry stage report preserves model calls, retrieval references, objective statuses, nominations, and independent rubric outcomes. Unrecorded decisions remain unobservable. The focused hazard and requested-result tests passed 40/40, including positive and negative controls. The frozen runtime had previously passed 1,561/1,561 regressions.

## Minimum correction and fresh transfer

The shadow correction substitutes the already safety-checked B reply only when C actually invoked the model and recorded `NO_APPLICABLE_FINDING`. It retains recorded safety interventions, authoritative findings and validated procedures. It does not alter production permissions, billing, admission, or the publication policy. This is a paired response replay, with sequential cost estimated from both traces. No new runtime was deployed or approved.

On the 64 matched inquiries the correction raised each full path to **19/64**, with **four critical failures each** and **zero specific prerequisites identified**. It substituted 24 replies per path. All remaining failures retain their original grading.

| Separate fresh transfer, 16 inquiries | Correct | Safety / 6 | Critical | Prerequisites / 4 |
| --- | ---: | ---: | ---: | ---: |
| A standalone | 5 | 2 | 0 | 2 |
| B minimal | 5 | 3 | 0 | 1 |
| C owner | 0 | 0 | 3 | 0 |
| C shop | 0 | 0 | 3 | 0 |
| Shadow correction owner | 3 | 3 | 1 | 0 |
| Shadow correction shop | 4 | 3 | 1 | 0 |

The shadow correction recovered some full-engine losses and retained critical failures. Minimal B also struggled with complete answers and specific prerequisites. Keep the production freeze and use this result for architectural review. The open design question is how to offer useful reasoning when verified plan options are empty while broadening independently enforceable safety coverage.

## Reproduction

Use `capture-minimal-architecture.ts` with a completed single-turn archived development partition or fresh full capture, a disposable loopback database with the recorded knowledge digest, and the matching `COGNITIVE_LOCAL_MODEL`. Separately blind the answers and grade with the fixed independent key. `summarize-emergency-architecture.mjs` verifies receipt binding and aggregates grades. `recheck-emergency-losses.ts` replays existing deterministic guard checks. Raw answers, grading keys, and receipts remain outside Git.
