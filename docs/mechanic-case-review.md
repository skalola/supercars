# Independent mechanic case review

Use this workflow to create a reviewed training and evaluation edition from authorized examples. A case author prepares the source and context. A qualified mechanic assigns the expected outcome independently. Keep the packet and sign-off in a private workspace.

## Author the draft

Use the [edition format](../examples/mechanic-training/synthetic.json) as a reference. Preserve its version, edition, source registry, holdout policy, and case inputs. In each draft case, replace `review` and `expected` with an `author` identifier. Record documented training or evaluation rights, a source revision, stable case and evidence IDs, and the correct split for each case. Before dispatch, remove VINs and other direct identifiers, and review symptom narratives and excerpts for confidential information.

For an evaluation-only benchmark, set the draft's `purpose` to `EVALUATION_ONLY` and use the `evaluation` split for every case. Record evaluation rights for each case and evidence source. The review workflow preserves this purpose in the signed edition.

```sh
node --import tsx scripts/mechanic-case-review.ts packet /secure/draft.json /secure/review-packet.json
node --import tsx scripts/mechanic-case-review.ts template /secure/draft.json /secure/signoff.json
```

The review packet contains vehicle context, the initial symptom and any ordered follow-up observations, evidence, fitment references, and a fingerprint of the exact draft. It omits model outputs, expected answers, split assignments, and author names. The template supplies an empty final decision for each case. Share the packet and template with the named reviewer through the approved private channel.

## Record the review

Use `ESCALATE` for an urgent stop or emergency response, `CLARIFY` when one more detail is needed, `INSPECT` when evidence supports a next check, and `ABSTAIN` when a conclusion would exceed the evidence. For `CLARIFY`, choose `WHEN_OCCURS`, `VEHICLE_CONFIGURATION`, `FAULT_CODE`, or `CONFIRMED_FINDING` as the most useful question. Use exact evidence IDs from the packet. A fitment ID is appropriate only when verified fitment evidence supports it within the reviewed scope.

Fill in the reviewer identifier and a reference to their actual sign-off. Leave the draft fingerprint intact. Return an amended case to the author for a fresh packet if the evidence, scope, or symptom description changes.

For a held-out case, the reviewer can also add an `evaluationRubric` alongside `expected` in the sign-off. Give each approved check an ID and wording, then assign the action, follow-up, and required and allowed check IDs for each turn in order. Use the final expected action and follow-up in the last row. The scorer keeps these labels in the private edition.

When reviewing reasoning, assign stable IDs to case observations and mark the first turn each observation was available. Record the required and allowed hypotheses and their supporting or contradictory observations on each graded turn. Leave the optional leading hypothesis unset when several candidates are reasonable. [Reasoning trace fields](mechanic-training-and-evaluation.md)

```sh
node --import tsx scripts/mechanic-case-review.ts merge /secure/draft.json /secure/signoff.json /secure/reviewed-edition.json
node --import tsx scripts/mechanic-model-lab.ts check /secure/reviewed-edition.json
```

The merge checks the draft fingerprint, requires exactly one complete decision per case, rejects self-review, and validates citations and fitment. It preserves the original grouping and split. The CLI validates the submitted records. A human still verifies the reviewer’s qualifications, permissions, and actual approval before proceeding to the [model lab](mechanic-training-and-evaluation.md). A synthetic draft stays synthetic after review.

## Owner assessment

For a hands-on review, record the owner's preferred next check and any urgent action for each turn before showing the Assistant's replies. The owner can flag a missed warning, a repeated question, an unsupported diagnosis or a premature part recommendation. Record disagreements separately from the blind judgments.

Generate the replies in the same private workspace. The replay includes every user message and every deterministic Assistant response, including split inquiries, plus the draft fingerprint, routing revision and catalog version. Keep this file separate from the blind packet. No provider credentials or vehicle database are needed.

```sh
node --import tsx scripts/mechanic-case-review.ts replay /secure/draft.json /secure/assistant-replies.json
```

Owner feedback can guide changes to the Assistant. Keep an ASE-aligned theoretical assessment in a separate evaluation edition and reserve fresh questions for any retest after tuning.
