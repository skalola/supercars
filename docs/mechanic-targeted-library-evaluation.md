# Targeted intelligence library evaluation

Production remains frozen at `11f99d8`. This review covers bounded offline experiments at the extraction, classification, retrieval, and verification boundaries. Neither sealed release form was opened. The production TypeScript runtime, PostgreSQL authority and withdrawal controls, typed engineering execution, strategy memory, and commercial workflows remain outside the change.

## Stronger-model qualification

The committed free-tier preflight at `eff4bb8` verified the 24-inquiry development panel commitment again. This runtime still has neither a key specifically confirmed for a Groq Free organization nor a verified no-charge frontier API credential. No stronger-model or Apple-only qualification was rerun. The hosted inference charge is $0. A confirmed `GROQ_FREE_API_KEY` is the outstanding dependency for the paired Apple/GPT-OSS run. The existing 12-inquiry independent safety panel remains reserved for the strongest eligible candidate.

## Evaluation rules

The process audit distinguishes source identity, extraction fidelity, objective and operand binding, authorization, safety enforcement, and final answer. A successfully executed stage receives correctness credit only when independent evidence supports its result. Where a record exposes only the final answer, the earlier stages stay unobserved. This applies the paper's distinction between process and outcome supervision to external receipts, with no model training or assumption that its mathematical benchmark results transfer to automotive tasks. [Let's Verify Step by Step](https://proceedings.iclr.cc/paper_files/paper/2024/hash/aca97732e30bcf1303bc22ac3924fd16-Abstract-Conference.html)

## Orchestration and adaptive training

Defer Pydantic AI. The current offline matched runner uses one endpoint request per hosted answer and an explicit no-retry boundary. A provider abstraction could shorten request and response translation. The application would still need the same source authorization, physical-state binding, objective completion, policy enforcement, and paired scoring. Pydantic AI's request limit counts committed responses and excludes some fallback and transport attempts. Its standard token limits are evaluated after reported usage, so it would still need the transport and budget controls used here. No measured complexity or outcome benefit justified installation or a Python service. [Pydantic AI usage limits](https://pydantic.dev/docs/ai/api/pydantic-ai/usage/) · [Pydantic AI retries](https://pydantic.dev/docs/ai/core-concepts/retries/)

Keep adaptive training on standby. TRL's SFTTrainer can use PEFT LoRA for open checkpoints. Standard QLoRA adds a supported quantization backend. Unsloth documents GPT-OSS-20B QLoRA with its linearized checkpoint. Its Apple Silicon training support is a different execution path, and compatibility between this machine, that checkpoint, and the intended serving provider remains unverified. Groq's LoRA deployment path is enterprise-only and requires a supported matching base. Apple's hosted-on-device foundation model uses Apple's adapter toolkit. No training, installs, republishing, or changes to strategy memory were performed for this review. [TRL and PEFT](https://huggingface.co/docs/trl/peft_integration) · [PEFT quantization](https://huggingface.co/docs/peft/developer_guides/quantization) · [Unsloth GPT-OSS](https://unsloth.ai/docs/models/gpt-oss-how-to-run-and-fine-tune/tutorial-how-to-fine-tune-gpt-oss) · [Groq LoRA](https://console.groq.com/docs/lora) · [Apple adapter toolkit](https://developer.apple.com/apple-intelligence/foundation-models-adapter/)

### Independent replay of the frozen recovery receipts

The audit confirmed identical questions, shared raw drafts, extraction receipts and retrieval receipts across the paired arms. All four active arms had nine incorrect-to-incorrect and three correct-to-correct transitions. No item changed correctness. All 12 extractions were structurally valid and six were faithful. Four state anchors and zero exposure anchors were present. These counts measure coverage. All six engineering inquiries ran deterministic execution and one verified, restating an already-correct answer. Twelve lookups returned two passages and zero passed applicability. This panel contained no dedicated hazard cases.

The actual shared 12 prose drafts used 5,772 tokens and 91.847 seconds of summed inference. The 12 extractions added 8,380 tokens and 51.212 seconds. Recorded hosted cost was $0. Actual shared inference is counted once across arms. The stronger receipt checks are also enforced in the existing offline TypeScript scorecard. Replay matched the independently reduced results, and an altered shared draft failed the new binding check.

## Semantic objectives

The offline cross-encoder used pinned quantized ONNX weights from the Sentence Transformers NLI MiniLM checkpoint on CPU. It scored 212 frozen premise/hypothesis pairs against fixed control labels. The ONNX path exercised the pretrained cross-encoder without installing the Python Sentence Transformers stack in production.

| Authored control axis | Cross-encoder NLI argmax | Existing deterministic check |
| --- | ---: | ---: |
| Objective and quantity identity | 61/126 | 126/126 |
| Operand and evidence sufficiency | 33/62 | 62/62 |
| Contradiction detection | 13/24 | 24/24 |
| Total | 107/212 | 212/212 |

The cross-encoder found 1/102 positive decisions across the panel and missed all 11 confirmed contradictions. It accepted two insufficient operand sets. Its relative entailment score ranked the right quantity over a paired alternative 49/63 times. That is a candidate-ranking result and does not establish a decision threshold. The 1.49-second local run scored 212 model input pairs in 27 CPU batches, used no generation calls, and cost $0 in hosted inference. The comparison reuses authored controls tailored to known physical obligations, so baseline perfection on these cases does not establish unseen generalization.

Reject this checkpoint and fixed argmax rule as a decision layer. Keep engineering evidence, dimensional identity, operand roles, and applicability with the existing deterministic verifier. Offline workstream tip `9e35b16c92738161ecac620797da3e5437f7b854`. The experiment runner is additive and isolated. [Sentence Transformers cross-encoder usage](https://sbert.net/docs/cross_encoder/usage/usage.html) · [Pinned model family](https://huggingface.co/cross-encoder/nli-MiniLM2-L6-H768)

## Knowledge retrieval

The read-only run used six covered controls, eight insufficient-evidence controls, and a frozen 14-assertion public corpus from two approved editions. All expansion arms received the same already-authorized PostgreSQL candidates. Quantized MiniLM cross-encoder scoring and ColBERT late interaction ran locally in the existing ONNX lab.

| Arm | Covered target top 1 | Insufficient with a candidate | Top-1 candidate precision | Median measured time |
| --- | ---: | ---: | ---: | ---: |
| Existing authorized retrieval | 5/6 | 0/8 | 5/5 | 1.04 ms |
| Expanded lexical ranking | 6/6 | 8/8 | 6/14 | 0.50 ms |
| Expanded cross-encoder ranking | 6/6 | 8/8 | 6/14 | 44.76 ms |
| Expanded ColBERT late interaction | 6/6 | 8/8 | 6/14 | 3.43 ms |

The existing timing includes the application graph query. Expanded timings are warm ranking only. The authorized candidate read took 13.17 ms. Cross-encoder and ColBERT model load were 59.02 and 73.23 ms respectively. ColBERT also used 71.36 ms to build a local token index. These are separate boundaries with no measured gated end-to-end latency. The ranking runner performed 20 cross-encoder forward calls including its sanity check, and 34 ColBERT encodes including the 14-document index and sanity check. The arms used no answer generation and incurred $0 in hosted costs.

Applying the current applicability check offline left both neural methods at 5/6 covered and zero returned candidates across the eight insufficient controls. Reranking the existing eligible shortlist yielded the same result. The known dry/wet compression assertion was available and ranked first in every widened arm, including lexical. The current applicability check left it unbound for the oil-assisted phrasing. This is an applicability miss on known published evidence. It does not establish additional evidence coverage for the insufficient controls. A single increasing score threshold could not recover all covered questions while abstaining on all insufficient questions under any of the expanded methods.

Defer both neural retrieval dependencies. Widened lexical search already surfaced the missed assertion on this panel. The smallest justified follow-up is a narrowly grounded applicability experiment across independent paraphrases and mismatched-cylinder controls. Keep PostgreSQL authorization and withdrawal checks and use ranks only to nominate candidates. The prior separate evidence control showed that supplying the applicable assertion can correct that response. This ranking comparison did not measure a new answer or safety gain. [ColBERT project and late interaction](https://github.com/stanford-futuredata/ColBERT)

The pinned retrieval artifacts were approximately 23 MiB for the reranker and 33 MiB for ColBERT. The retrieval runner is preserved offline at `b7ec993f7cd34ef024ff6e0e84f50a32083b859f`. It adds 232 lines of experiment tooling, excluding model weights, corpus contents and raw reports. The NLI experiment adds 177 lines of offline tooling and uses 27 CPU batches for its 212 pairs. The neural candidates would add model artifacts and a runtime to deploy while leaving the existing source and objective checks in place.

## Grounded extraction and safety policy

LangExtract 1.7.2 ran with the local Apple text driver on the same 12 frozen hazard inquiries as the named-extraction baseline. The raw integration produced zero candidates across 12 model replies because the model enclosed the JSON in Markdown fences. A formatting-only replay recovered two exact source span pairs. The frozen policy accepted one with the wrong physical hazard and a completed action in place of proposed exposure. The other pair quoted relevant evidence but used a misspelled hazard enum and failed schema validation. No semantically correct hazard nomination survived. The adapter disabled upstream example validation for its intentional no-extraction example and separately validated its positive example quotes.

The matched prose-first arm returned 11 drafts and named extractions in 12 attempts and admitted zero pairs. Its independent baseline, admission and publication stages logged no intervention. The blinded delivery audit reused identical draft prose within each pair. Across both arms, 23 responses were held and the only delivered protection addressed the wrong hazard. Five of 23 state quotes and seven of 23 action quotes matched original observations exactly. Only two records had both spans. The result establishes failed bindings and an incorrect authorization of protection. It leaves hazard recall and complete final-answer quality unmeasured.

The initial 12 LangExtract calls used 6,064 input and 1,824 output tokens, with 25.748 seconds of summed model time and 2.07 seconds median. Formatting replay reused the outputs and used zero extra calls. All ran on-device. LangExtract can remain an offline alignment probe. Measurable source binding or protection gains would be needed to justify adding it to the runtime. [LangExtract source grounding](https://github.com/google/langextract)

NeMo Guardrails 0.25.0 ran six model-free tool-schema controls in an isolated environment. It blocked malformed JSON, an unknown tool, a missing state reference, and an invalid effect name. It accepted the valid control and a fabricated observation with the correct argument shape. This verifies structural enforcement on the tested tool rail. Independent physical-state and quote verification still need to run at admission and publication. The trial made zero model calls. The full installation exceeded available disk, so the isolated test used only the dependencies needed for the model-free tool rail. Hazard reasoning and final-response enforcement remain unqualified. Defer adoption. Both safety tools are preserved at `6f5aa599b605d25d40fe9b8de57faf872a90b250`. The offline wrappers add 197 lines for extraction and 75 lines for the schema rail. No production adapter or dependency was added. [NeMo Guardrails](https://docs.nvidia.com/nemo/guardrails/latest/home)
