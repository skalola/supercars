# Loaded circuit voltage and recovered refrigerant mass

Both local agents earned **8/8 on the previously seen A1–A8 workshop form**, up from 6/8. Only the A6 and A7 replies changed. The first attempt on this form was 0/8. A point requires every element of the original first-reply criterion. [Original grading criteria](../workshop-transfer-review/rubric.json) · [Previous replies](../intervention-review/workshop-replay-v140.json) · [Current replies](./workshop-replay-v141.json)

| Case | Decision from the shop's measurements | What remains unknown |
|---|---|---|
| A6, slow blower | Under the same load, 12.6 V at the battery minus 0.2 V across the feed and 2.1 V across the return leaves 10.3 V across the motor. The return loses more. | The measurements alone do not establish a failed motor or which connection caused the loss. |
| A7, warm cabin | With complete recovery documented, 260 g recovered against the vehicle's 480 g label is a 220 g shortfall. | The mass comparison cannot locate a leak or establish compressor performance. |

The shared reader binds a reading to its endpoints or to its role as recovered or specified mass. It supports volts and millivolts, grams and kilograms, and asks a focused follow-up when test timing or recovery completeness is missing. It accepts explicit observations and a single nominal label value. Wording outside the supported patterns, charge ranges, and conflicting or differently located readings fall through to the existing assistant. [Implementation](../../../modules/mechanic-intelligence/domain/workshop-quantity-balance.ts) · [Cross-agent regression tests](../../../tests/workshop-quantity-balance.test.ts)

## Verification

| Local check | Consumer | Partner |
|---|---:|---:|
| Targeted development criteria recorded before implementation | 0/7 → 7/7 | 0/7 → 7/7 |
| Familiar multiple-choice audit | 36/38 | 36/38 |
| Previously captured replies reproduced on other workshop inquiries | 39/39 | 39/39 |

The seven targeted inquiries vary which side loses more, equal losses, unknown loading, partial or unconfirmed recovery, excess charge and matching mass. Both agents used the local deterministic path. All 1,194 local unit tests, TypeScript and targeted ESLint passed. [Development criteria](./probes.json) · [Baseline replies](./consumer-investigation-routing-v140.json) · [Final replies](./consumer-investigation-routing-v141.json)

## Blind release gate

Candidate revision is `consumer-investigation-routing-v141`. The local code fingerprint is SHA-256 `1d50442f2fba8a59ab5dffb88675e74e4bfd7aca9311db96b85ec10646f900bd` across 740 files, using the file selection and digest method documented on the owner form. No reserved inquiries were submitted to either agent in this batch. The owner records acceptable answers and the required score privately before the first-reply run. Vercel remains on hold. [Owner review instructions](../../../docs/ase-owner-review-form-2.md)
