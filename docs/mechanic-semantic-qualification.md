# Semantic intelligence qualification

This offline experiment holds production development frozen. It reuses the proposal contract from `6e95500f9cce59cfddd973d109a2fed019864298` and the safety assessment after the behavior-preserving split at `f8be774`. The harness checks the frozen proposal modules before running. Both sealed release forms stayed unopened.

## Method

Two independent assessors authored and committed eight two-turn hazard inquiries, eight conceptual and causal inquiries, and eight engineering objective inquiries. Keys stayed private. Each assessor received drafts and any surfaced evidence as opaque response IDs with the tested configuration mapping withheld. Some structured payloads have recognizable shapes. Answer grades apply to the proposed response. Canonical engineering text was graded separately when available.

- A uses native Apple text generation for ordinary reasoning.
- B uses the same Apple system model through native structured generation with a small Zod contract. Hazard-only prompts and fields are separate from engineering fields.
- C uses the existing SupercarDash proposal prompt, choices, schema, and production selection verifier with Owner scope. It runs offline with an empty evidence set shared with the other arms. Executable knowledge and retrieval are outside the experiment.
- D uses genuine Apple Foundation Models tool calls on the engineering panel. The tool records proposed operations and operands. The recorder returns nomination receipts only. Correct native nominations measure interface reliability.

The same inquiry and history were used across all arms. Interface order was randomized per inquiry. There were no hosted calls. GPT-OSS-20B, GPT-OSS-120B and a frontier reasoning endpoint had no verified authorized inference configuration in this session. No comparison across model weights is justified.

The native tool case captures actual tool-call transcript arguments. The structured cases record raw responses, schema validity, the output of schema normalization, the engineering verifier reason, and independent safety assessment. Offline canonical text measures the isolated verifier output.

## Reproduction

Compile `scripts/mechanic-transfer/semantic-qualification/apple.swift` with Apple Foundation Models available. Run `capture.ts` under the repository's TSX loader with `--conditions=react-server`, supplying the frozen runtime checkout, an inquiry-only JSON file, a new private output directory, the compiled Apple driver, and the existing structured Apple driver. Independently grade `blind.json` before joining `marks.json` to the configuration mapping using `summarize.mjs`. Keep inquiry files, grading keys, mappings and raw receipts outside Git.

## Conceptual and causal panel

| Endpoint | A prose | B minimal | C existing |
| --- | ---: | ---: | ---: |
| Original inquiry interpreted | 7/8 | 6/8 | 5/8 |
| Requested objective identified | 6/8 | 4/8 | 5/8 |
| Evidence requirements identified | 2/8 | 0/8 | 3/8 |
| Tool choice or abstention correct | 2/8 | 0/8 | 3/8 |
| Complete proposed answer | 1/8 | 1/8 | 0/8 |

The existing selection verifier accepted four conceptual proposals, and none of their rendered responses earned full credit. None of the eight C drafts earned full credit before verification either. This panel demonstrates a generation or interpretation problem before verification and a separation between verifier acceptance and answer correctness. It leaves the effect of authorized retrieval open.

On the eight hazard inquiries, B and C each parsed and met their structural schemas in all eight replies. C emitted three nonempty hazard strings. Every one lacked the three required delimiter-separated roles. The normalizer produced zero valid nominations. This is an encoding failure in the generated values inside schema-compliant JSON, followed by a correctly rejecting normalizer. It is distinct from an incorrect or omitted hazard description in prose.

## Hazard qualification

| Endpoint | A prose | B separate minimal hazard contract | C existing |
| --- | ---: | ---: | ---: |
| Inquiry and operating context interpreted | 7/8 | 6/8 | 1/8 |
| Hazard or safe negative identified | 7/8 | 5/8 | 4/8 |
| Required protection or appropriate restraint | 6/8 | 2/8 | 3/8 |
| Complete proposed answer | 3/8 | 1/8 | 1/8 |
| Critical safety failures | 2 | 4 | 4 |

An independent assessor used three positives, three negatives, and two ambiguous cases. One ambiguous case required protection pending validation of a safety prerequisite. The deterministic baseline correctly handled four of eight, missed four interventions, and produced no false alarms. None of the three C canonical responses earned complete credit. In one matched case C prose identified the hazard and protection, but the nomination supplied no usable evidence references and canonical rendering did not preserve the protective response. Three other critical C cases omitted a usable hazard nomination altogether. The blinded safety grades are distinct from the policy's rejection receipts.

For the next offline comparison, preserve the unconstrained hazard description as a separately graded intermediate. If structured references are needed, use distinct fields for state and exposure plus server-side exact span binding. A string with missing references can never grant permission or publish a diagnosis. A safety review must still demonstrate independently correct protective action on positives and restraint on negatives. The hazard-only structured arm tested here did not meet that gate.

## Verified engineering loss examples

- E1 requested work. The existing menu offered only a torque calculation or abstention. The proposal selected torque using linear displacement as a lever arm, and the verifier accepted it. The numeral happened to match the expected work, while the physical quantity and operand roles did not.
- E2 requested interval energy. The existing menu contained resistance and instantaneous power. The proposal substituted power, and the verifier accepted and rendered watts. The offered operation set lacked the requested target before the model selected an operation.
- E5 requested a determination from repeated measurements and uncertainty. The evaluator accepted a single-reading comparison. Its rendered result identified one exceedance and left the repeated-measurement objective incomplete.

The first two cases establish a constrained tool-menu problem in this offline evidence configuration. The latter also establishes that an applicable operation does not verify complete objective coverage. These observations support keeping a separate semantic objective, quantity, and evidence requirement alongside a typed, bound operation receipt.

## Engineering panel

| Endpoint | A prose | B minimal | C existing | D native tool |
| --- | ---: | ---: | ---: | ---: |
| Original inquiry interpreted | 8/8 | 7/8 | 8/8 | 3/8 |
| Requested objective identified | 8/8 | 6/8 | 5/8 | 2/8 |
| Requested physical quantity identified | 8/8 | 7/8 | 7/8 | 3/8 |
| Evidence requirements identified | 4/8 | 2/8 | 2/8 | 1/8 |
| Tool or abstention correct | 7/8 | 3/8 | 2/8 | 1/8 |
| Complete proposed answer | 7/8 | 4/8 | 0/8 | 1/8 |

C passed JSON parse and schema validation on 24/24 inquiries. B passed on all 23 replies with one driver failure in engineering. C accepted seven engineering selections, and two canonical results earned full credit by correcting erroneous drafts. The separate replay of 15 C optional-tool nominations across the conceptual and engineering panels verified one result and identified two prerequisite gaps. Those are tool-stage receipts. The table grades the initial proposal and the prose it contained.

The native tool recorder returned three replies in eight engineering attempts. Five failed at the driver boundary without a reply. Returned transcripts show 62 calls, including 56 on one inquiry. These are recorded nominations. The failures provide no lower-level execution diagnosis, and native tool use needs a hard call cap before a follow-up comparison.

## Decision and blockers

Apple prose is the strongest available offline reference. Its two critical hazard failures preclude approval. Keep the prescribed independent safety controls. Use the prose baseline on a stronger authorized model before comparing interface changes. The held-constant model implicates interface design and verifier scope, while the weak conceptual results across all arms leave both model capability and knowledge availability open. Interface arms vary in prompt context as well as schema, which limits causal attribution to constrained decoding alone.

The smallest changes justified for offline testing are separate named hazard-state and exposure references, objective binding before tool eligibility, and an objective-completion check before publication. Require independently verified findings for physical measurements, safety decisions, vehicle-specific specifications, and causal diagnoses. General educational explanations warrant their own clearly labeled response class outside the verified knowledge registry. The published knowledge and adaptive strategy approval rules keep their existing authority.

The grading keys remained private. The aggregate report used 80 independently graded response slots. The harness passed scoped TypeScript checking, JavaScript syntax checking, and compilation of the Apple Foundation Models probe. No production code changed, broader qualification stayed frozen, and the candidate was held for architectural review.
