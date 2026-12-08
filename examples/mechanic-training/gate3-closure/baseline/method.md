# Engineering baseline before Gate 3 reasoning changes

The four conditions use the 24 exposed engineering inquiries and eight exposed transfer inquiries with the same user turns, on-device driver digest and commercial/owner cohorts. The app export was built at `0dab28c`; the only changes between that revision and starting revision `c16c7d9` are the integrated-tools reports and recorded evaluation artifacts. The mechanisms compared below were frozen before any runtime edits in the new sprint.

| Arm | What ran |
| --- | --- |
| A | Apple SystemLanguageModel, generic instruction, original user turns and a one-field answer schema. Each audience is a separate actual inference under the same prompt. |
| B | The same model with optional authorized engineering calculations, extracted readouts and original turns. A validated nomination replaces the draft with the existing engineering presentation. Both strings and the actual tool result are recorded. |
| C | The B pathway with the published, permission-filtered PostgreSQL search enabled. Authorized assertion text is included before generation. Empty retrieval leaves the generation prompt identical to B. |
| D | Authenticated owner browser and metered shop API through the existing production-built adaptive application. Ordinary gating, follow-up handling, evidence permissions and safety checks execute. The app uses the loopback-only provider transport and the same Apple driver. |

A–C are offline ablations of the existing recovery evaluator. Their narrower contracts expose draft and tool effects. B/C share the recovery lab's optional-calculation presentation and intentionally omit full routing, so B−A includes the effect of introducing structured observations and the tool interface as well as arithmetic. C−B isolates adding permitted retrieved passages. D−C includes multiple production controls and cannot identify one module by itself. A/B/C receive the supplied user transcript also on the multi-turn item; D executes the real app follow-up flow. Local inference uses greedy sampling with an 800-token completion ceiling. Apple exposes no separately pinnable OS-model weight digest. Local timings under concurrent D capture should not be used to size hosted production capacity.

The four original question and grading-key hashes are pinned in each D header and checked against A–C headers. No grading key, source hint or expected result is passed to the model. The D capture used a dedicated synthetic organization, API credential and a loopback PostgreSQL schema containing 19 published assertions; the A–C runner checked the identical knowledge hash. No hosted-provider measurement was taken. Exposed engineering panels are development measurements.

For reproduction use a fresh output directory. Run `engineering-layer-panel.cjs` with `node --conditions=react-server --import tsx` from a matching clean export, giving it the private sealed panel root and a new JSONL path. Run the existing `capture-application-form.ts` in normal-only mode once for each panel, with a fresh receipt per form. Re-grading differing outputs requires inspection against the same private keys. Run `node scripts/mechanic-transfer/verify-engineering-layer-panel.mjs examples/mechanic-training/gate3-closure/baseline` to validate the saved grade bindings and recompute the totals. The grader credited correct results with specified units and explicit requested explanations or prerequisite clarifications. A technically correct intermediate calculation alone cannot establish a complete response. The prior panel's accepted treatment of the nominal comparison with no tolerance was retained for comparability.

## Answer-stage observations

- On the perpendicular-arm and hydraulic-cylinder inquiries, the engineering tool conditions nominated an operation and produced a validated numerical result. In the latter case the native draft had the wrong magnitude. The checked calculation changed the answer materially.
- On the request for both a signed pressure difference and a percentage of nominal, an arm that selected a valid subtraction returned the absolute difference only. Numerical success on one requested output did not earn full credit.
- On the circuit shunt inquiry, the standalone and calculation conditions correctly gave the voltage, while the owner application issued guidance about the safety of an ohmmeter measurement and the shop application reported insufficient evidence. This separates a routing or composition loss from arithmetic failure.
- On the pressure-to-current conversion, B did not explain the missing relationship. C retrieved a pressure assertion which could not establish an electrical transfer function. C's model response failed structured decoding; the output is retained as a failed attempt. Retrieval, mathematical validity and output decoding are separately observable.
- A one-word choice of “alignment sheet” identifies the right document but omits the distinction between measured alignment and invoiced work in the precommitted rubric. We scored it incomplete. Crediting the bare document name instead would add one point where that response occurred.

## Frozen results per audience

| Assessment | A native | B engineering tools | C tools and verified search | D full application |
| --- | ---: | ---: | ---: | ---: |
| Previous 24-item engineering assessment | 9/24 | 16/24 | 16/24 | 17/24 |
| Previous eight unfamiliar transfers | 2/8 | 2/8 | 2/8 | 3/8 |

Both audiences earned the same totals. On unfamiliar series connectivity, A's explicit 60-ohm answer and B/C's 60-ohm drafts were correct. B/C then nominated subtraction and returned a validated 30-ohm difference. D gave ohmmeter precautions or reported missing evidence. At the supplied lower limit, A and B/C native drafts correctly rejected the measured pressure by 4 kPa; B/C replaced their useful verdict with a bare difference, and D also returned a difference without the verdict. The bad operating-point power example failed at A: the model recognized the observations were unrelated but incorrectly required resistance instead of simultaneous voltage and current. B/C simply answered “No”; D did not identify the missing comparable operating point. Common transfer failures therefore include missing domain prerequisites, suppression of correct native content, and failure to recognize the requested outputs.
