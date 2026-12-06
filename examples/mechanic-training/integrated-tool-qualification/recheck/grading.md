# Exposed engineering regression

The fixed local candidate `1a6f4c9` answered **17/24** correctly for each audience on the same material previously used to identify defects. The original candidate answered **15/24** for each audience. Two previously missed items improved for each agent; no previously correct final reply regressed. The original [qualification scores](../panel/scores.json) and [original grading method](../panel/grading.md) are preserved.

| Assessment | Earlier owner / shop | Repaired owner / shop |
|---|---:|---:|
| Field | 4/8 each | 5/8 each |
| Extension | 5/8 each | 5/8 each |
| Controls | 6/8 each | 7/8 each |

Both agents now recognized that the two speed observations were taken at incompatible operating points. Their user-visible explanations identified the missing comparable observations. This path recorded no metered run, so its successful abstention establishes final-answer behavior only. Both agents also selected the parallel-network operation, supplied the correct resistance operands and gave the correct equivalent value. The report-format conversion still returned an unhelpful fallback in both audiences. Providing the offered capability to a planner is insufficient to establish that the planner uses it.

Correct final answers with the full required operation and valid operands recorded improved from 15 to 16 for the owner and 14 to 15 for the shop. The repaired owner recorded 23 local model calls, 8,254 input tokens and 1,700 output tokens. The repaired shop recorded 21 calls, 7,590 input tokens and 1,606 output tokens. Neither recorded a provider error.

The independent automated evaluator verified the same question and key hashes, reapplied the prior rubric, and reviewed every change in displayed text, tool nomination, operands, result and disposition. The [recheck scores](scores.json) bind to these new actual first attempts. The release thresholds remain unmet.
