# A1–A8 passage comparison

Both agents received the same inquiries in fresh local conversations. The normal arm used the shipped manual ranker. In the supplied arm the application received an exact passage from the same snapshot at the retrieval boundary. Neither received the rubric, an answer key, or the subject label. The runner checks page, section and passage SHA-256 before use, and records callback traces, visible answers and citations. All 32 prompts produced single inquiries in the consumer conversation router. The owner’s reserved release form was excluded.

## Results

Scores count first replies meeting every frozen text check. The two agents had identical totals in each arm. The locally authored questions were selected to have supporting material in this edition. These are conditional tests of this corpus and local application paths, with zero provider calls.

| Form and evaluation point | Normal search, per agent | Supplied passage, per agent |
|---|---:|---:|
| Initial eight operating-principle questions, before changes | 0/8 | 0/8 |
| Same questions on the delivered code | 5/8 | 8/8 |
| Separate eight operating-principle questions, before changes | 0/8 | 1/8 |
| Same separate form after the shared fix | 3/8 | 8/8 |
| Eight fault-isolation questions before adding the input/response distinction | 0/8 | 0/8 |
| Same diagnostic form after the distinction | 2/8 | 2/8 |
| Final untouched mixed form, first run on delivered logic | 2/8 | 3/8 |

[Initial form and criteria](./comparison.json) · [Initial baseline](./comparison-before.json) · [Initial form replay](./comparison-delivered.json) · [Operating-principle confirmation baseline](./confirmation-before.json) · [Confirmation replies](./confirmation-delivered.json) · [Diagnostic baseline](./diagnostic-final.json) · [Diagnostic replay](./diagnostic-delivered.json) · [Untouched mixed form](./mixed-holdout.json) · [Mixed first replies](./mixed-holdout-delivered.json)

## Interpretation

- **Shared answer-path failure.** Both local paths often attached a source to a case but omitted its content even when the question explicitly asked for expected operation. The shared intent logic now distinguishes a mechanism question from a component verdict. Ranking uses adjacent matching technical terms to support searches with a workshop preamble. Existing urgent guidance, supported measurements and repair decisions retain precedence.
- **Narrow diagnostic gain.** With pressure at an automatic-transmission band servo or a brake wheel cylinder, both agents can now explain why inlet pressure alone cannot verify downstream movement. This requires a passage relating the input and motion on a component in the inquiry. The answer requests verification of actual travel or engagement. Questions that also supply position evidence do not qualify for this shortcut.
- **Ranker failure.** On the operating-principle confirmation, normal search answered the thermostat, transmission band and torsion bar questions. It confused a universal joint with a slip joint, retrieved brake plumbing for a friction question, missed the ignition ballast resistor, selected a pressure switch for compressor thermodynamics, and described the closed power-valve condition when the question concerned opening. Correct supplied passages resolved all five.
- **Diagnostic reasoning remains incomplete.** Even with useful underlying principles, the local agents struggled with controlled substitutions, evidence that weakens a hypothesis, and separating ordinary function from proof of failure. The mixed form also exposed rejection of usable supplied passages when wording or component recognition fell outside the expected pattern.
- **Scoring limitations.** The automated scores are reproducible but rely on wording. In the first form, the normal slip-joint reply described fore–aft movement without using the rubric’s expected terminology. On the final mixed form the steering reply described opening the oil passageways without using the grader’s routing verb. Conversely, the expansion-valve reply earned a keyword point while referring to thermal-bulb pressure instead of inlet pressure. Neither a cited page nor the aggregate score guarantees the correct physical explanation.

The forms, rubrics and source locators were fixed before replies were viewed. Initial and diagnostic development forms were subsequently replayed. The final mixed form was authored after the answer logic was frozen, scored on first exposure and was not used to tune it. No official ASE questions or external human grading were used.

## Reproduction

Run `node --import tsx scripts/ase-passage-ablation.ts examples/mechanic-training/passage-ablation/mixed-holdout.json <new-receipt.json>` from the repository root. Each receipt includes its form digest. Existing receipt files are protected against overwrite. No production database, Vercel deployment or hosted model is involved.
