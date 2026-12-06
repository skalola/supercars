# Independent engineering tool grading

**Gate 3 remains open.** This panel tested 24 inquiries through each actual application audience on local candidate `2d6d867`. It sampled engineering behavior. Its results do not qualify the complete integrated system.

| Form | Owner correct final | Shop correct final | Owner correct with required operations recorded | Shop correct with required operations recorded |
|---|---:|---:|---:|---:|
| Field | 4/8 | 4/8 | 4/8 | 4/8 |
| Extension | 5/8 | 5/8 | 5/8 | 4/8 |
| Controls | 6/8 | 6/8 | 6/8 | 6/8 |
| All forms | 15/24 | 15/24 | 15/24 | 14/24 |

The independent automated evaluator inspected the original inquiries, sealed criteria, reported operands with units, trace outputs, public answers and shop dispositions. The grading script verifies each receipt, question and rubric digest, the shared candidate/build, model driver and knowledge snapshot, and one completed attempt per audience and item. Each private decision binds to a digest of its actual answer. The public [scores](scores.json) contain hashes of those decisions. No human technician approval or blind ASE release result is implied.

The score separates four questions. Did the model nominate the operation? Did the application execute it using applicable operands? Did the arithmetic work? Did the answer address the user's question? A formula may perform correct arithmetic on observations that cannot be combined. A deterministic verifier may promote a simpler nomination to the appropriate comparison or loaded-path calculation. The assessment credits that application-level selection when the trace and final answer support it. A correct reply without a corresponding recorded tool operation receives final-answer credit only. The shop returned one such flow calculation.

Both audiences selected a gear ratio using readings from different operating points, applied a series formula to a parallel network, and returned a numerical margin without the required lower-limit conclusion. They also withheld numeric conversion when dimensions were incompatible but failed to tell the user why. The controls showed that both agents can correctly apply the supplied closed interval, upper limit, and loaded circuit relationship. They also used a corrected electrical reading. The capture retained only the final user-visible reply in that conversation, leaving the initial clarification ungraded. Both agents correctly identified a nominal comparison result; their extra layout advice was irrelevant to the task. Requiring an explicit statement about absent tolerance on this item would reduce each audience's total by one.

The owner recorded 24 provider calls, 8,634 input tokens and 1,856 output tokens. The shop recorded 22 calls, 7,969 input tokens and 1,749 output tokens. Neither recorded a provider error. Median elapsed times were 1.857 seconds for owners and 1.483 seconds for shops. Nearest-rank 95th percentiles were 2.408 and 1.781 seconds respectively, including the owner browser or partner API transport. These were local model runs; hosted prices and hosted cost per correct inquiry remain unmeasured.

The scorer accepts the public panel directory and the separately held private grading directory. Its output must match the checked-in scores. Adding `--worksheet <group>` emits private review material and must use a private destination. Fresh test data will be required after application changes.

```sh
node scripts/mechanic-transfer/grade-tool-panel.mjs examples/mechanic-training/integrated-tool-qualification/panel "$PRIVATE_GRADING_DIR"
```
