# Workshop answer selection and transfer

Both applications now use the requested electrical quantity to constrain model tool selection and validate the selected calculation. A same-load power inquiry that the existing circuit reader can resolve uses deterministic arithmetic. For diagnostic questions, arithmetic can support an explanation. A bare subtraction no longer counts as an interpretation of a pattern.

For a cooling fan commanded on with no observed movement, the shared service uses the existing fan evidence to identify the loaded supply, ground, drive and physical response checks. For warm idle-biased fuel correction without bank labels, it gives a conditional intake leak check and names the bank, metering and closed-loop conditions that must be verified. These changes use the existing data and metering paths.

## Paired development assessment

The new form had eight original inquiries, one per A1–A8 domain, with emphasis on transfer of the preceding sprint's diagnostic reasoning. It was scored against a fixed 8/8 threshold per audience. Both agents improved from 5/8 to 7/8. Both answered the power, fan and trim inquiries correctly. Both asked for the cylinder leak outlet when the report had already named it. The evidence model already distinguished intake, exhaust and crankcase outlets. The observation parser missed an ordinary description of air flowing out. A separate change recognizes outward flow and preserves the exclusions for hypothetical, negative and historical observations.

| Normal application answers | Owner | Shop |
| --- | ---: | ---: |
| Targeted Form 8 before changes | 5/8 | 5/8 |
| Targeted Form 8 on the first candidate | 7/8 | 7/8 |
| Previous Form 7 on the first candidate, replay | 8/8 | 8/8 |
| Targeted Form 8 on the final candidate, replay | 8/8 | 8/8 |
| New transfer form on the final candidate | 3/8 | 2/8 |

The supplied-reference arm returned the same scores for each row. The final revision passed the production-mode build, TypeScript, 1,011 clean-checkout unit tests, 1,262 working-checkout unit tests and four adjacent browser/API regressions. Deployment remains on hold.

## Transfer findings

The transfer questions changed the evidence as well as the wording. In one case the user explicitly said no leak-down test had been performed. Both agents asked for the setup of that unperformed test. In another, the shaft readings came from different days and loads. Both subtracted them anyway. Both also subtracted fuel corrections measured on different banks. The quantity guard operates on recognized request clauses. The broader planner still needs a check that the underlying observations belong to a comparable test.

Two other misses involved interpreting vibration at the same road speed in different gears and warm A/C vents with a running condenser fan. For the wheel swap with a simultaneous pressure change, the shop explained the confounder and asked for a controlled comparison. The API classified that reply as `ABSTAIN`. The scorer requires `ANSWERED` for shop credit, including when the explanation itself satisfies the engineering criterion. This is a product-contract and scoring discrepancy worth resolving before the next assessment.

## Assessment method

Codex authored the questions and graded the first reply against the prespecified criteria. Each evaluation used the signed-in owner interface and authenticated shop API on loopback PostgreSQL. The local inference transport ran the on-device model. No hosted provider or production database was used. The supplied-reference arm repeats the same questions. Replay results measure regression coverage. A new transfer form was written after the final code revision was frozen. These panels do not independently establish ASE exam performance.

[Development form commitment](commitment.json) · [Transfer form commitment](transfer-commitment.json) · [Aggregate execution and grading receipts](summary.json)
