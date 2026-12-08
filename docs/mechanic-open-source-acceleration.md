# Open-source intelligence acceleration

Production remains frozen at `11f99d8`. The evaluation branch holds offline tooling and observations. Both sealed assessments remained unopened. A component can earn adoption by improving its own functional contract, reliability, observability, efficiency, maintainability, or independent testability. Verified source authority, physical safety, deterministic execution, strategy publication, and commercial controls remain admission requirements for assembled behavior.

The prior library evaluation asked several tools to do work outside their intended roles. This iteration separates discovery, alignment, policy enforcement, inference transport, constraint checking, numerical execution, adaptive feedback, and trace export. No authority follows merely from a model rank, an exact span, a solver result over unverified premises, or a structurally valid provider response.

## Inference transport

Evaluated AI SDK 6.0.343 and the Groq adapter 3.0.86 from the existing isolated lab. The same synthetic provider responses reached the direct transport and `generateText`. The five paired controls were normal completion, absent usage metadata, HTTP 429, malformed JSON, and timeout. All ten requests terminated in the local fixture. Both arms made one attempt per case with retries disabled. No public API or on-device model calls ran.

The SDK preserved completion text, raw usage, the rate header and retry-after timing, and surfaced invalid JSON and aborts as errors. Two differences matter at the existing provider boundary:

- The adapter sent Groq's deprecated `max_tokens` field for `maxOutputTokens`. The current direct path sends `max_completion_tokens`.
- The fixture reported a provider total of 29 tokens and individual input/output counts of 20 and 7. SDK normalized `totalUsage.totalTokens` to 27. The raw total survived and must drive native reservations. Missing raw usage remained missing and must fail closed before billing reconciliation.

Admit the SDK experiment as a reusable conformance probe only. A future narrow replacement for provider translation must preserve the exact request limit, authentication, raw usage and existing transport reservations. The probe did not cover production structured tool traffic or commercial authorization. Keep the direct production provider unchanged. No overlapping framework was installed. LiteLLM remains deferred because the current requirement is access to a verified Free project, rather than a proxy or broader model dispatch. [AI SDK generateText](https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-text) · [Groq request fields](https://console.groq.com/docs/api-reference) · [LiteLLM proxy architecture](https://docs.litellm.ai/docs/proxy/architecture)

The existing free-tier preflight revalidated the frozen 24-inquiry panel. Neither a confirmed `GROQ_FREE_API_KEY` nor a no-charge frontier credential was present. Stronger-model comparison remains blocked. Hosted inference cost for this iteration was $0.

## Safety policy and grounding

Keep LangExtract at the alignment boundary. Its independently checked source intervals can locate text after hazard interpretation proposes the physical state, intended action and exposure. A separately qualified interpretation and a scope-aware exact binding are required before policy evaluation. A malformed or role-mismatched extractor receipt cannot nominate protection.

Nine offline controls composed a LangExtract-shaped alignment receipt, a synthetic qualified interpretation, a real model-free NeMo tool rail when invoked, and the unchanged physical safety admission and publication functions. They covered exact wrong-role evidence, fabrication, missing extraction, a qualified negative, and a blocking policy. The valid positive admitted protection. Wrong-role alignment was rejected; the independently admitted hazard still produced protection. Extraction failure without admitted protection held the draft. With an independent admitted hazard or deterministic protection, extraction failure preserved the protective response. A NeMo hold also preserved already-admitted protective guidance. The reviewer supplied the qualified hazard and alignment fixtures. The experiment did not re-run LangExtract on these inputs or qualify live hazard interpretation. It used zero model calls. Preserve this composition as an offline policy test. NeMo is a candidate for an independent structural tool rail, conditional on complete automotive safety qualification and measured simplicity. [LangExtract](https://github.com/google/langextract) · [NeMo Guardrails](https://docs.nvidia.com/nemo/guardrails/latest/home)

Workstream commit `cfd16331638f7ae6e88437c048d5b388810a8119`.

## Candidate discovery and applicability

Replayed the same frozen ColBERT, cross-encoder and PostgreSQL lexical candidate ranks against a separate comparison applicability prototype. The offline evaluation revalidated 14 assertion identities and revisions against the authorized source snapshot. The prototype binds the measured comparison and retest conditions independently of ranking. It permits the published dry/wet principle to explain why different cylinders do not support a causal conclusion. It does not treat that mismatch as a confirmed diagnosis.

| Evidence selection | Covered | Insufficient controls receiving evidence |
| --- | ---: | ---: |
| Existing path | 5/6 | 0/8 |
| Widened lexical + applicability prototype | 6/6 | 0/8 |
| Cross-encoder candidates + same prototype | 6/6 | 0/8 |
| ColBERT candidates + same prototype | 6/6 | 0/8 |

On ten additional authored comparison controls, the prototype scored 9/10 versus 7/10 for the existing method. One supported fuel-correction comparison remained missed. Use the narrow applicability prototype for further offline evaluation. Neither neural discovery method beat widened lexical search on these controls. Retain both as optional discovery mechanisms when broader independent evidence shows a ranking need. No model or answer generation reran. The replay does not measure whole-system correctness, live withdrawal, or a new ranking latency benefit. Candidate provenance and PostgreSQL authority remain required before serving any assertion. [ColBERT](https://github.com/stanford-futuredata/ColBERT) · [Cross-encoder reranking](https://sbert.net/docs/cross_encoder/usage/usage.html)

Workstream commit `c6073a3a580884f88d5a1dd28468c6150c137f60`.

## Adaptive strategy feedback

The offline contract replay used before/after publication receipts from existing public synthetic Owner and Shop controls. All 32 observed stage expectations matched. It rejected 32 injected corruptions covering false reuse, inapplicability, overclaimed conflict or missing evidence, wrong verification stages, and missing provenance. No optimizer or provider calls ran.

Admit a narrow, read-only stage feedback interface for future offline work. DSPy can express a typed decision and stage-specific metric. GEPA can use that metric and corresponding diagnostics to propose prompt changes when real held-out failures justify optimization. ACE can use verified failure codes to propose context deltas for review. Synthetic mutations establish that the feedback detects those faults. They provide no library-side optimization gain estimate. Keep strategy memory and publication unchanged and require independent verification before any reuse promotion. [DSPy GEPA](https://dspy.ai/api/optimizers/GEPA/overview/) · [ACE](https://arxiv.org/abs/2510.04618)

The independently declared replay additionally withheld 24 stage decisions: 12 without publication, eight without applicability, two needing evidence, and two in conflict. It rejected 12 separate missing-provenance controls and rejected a digest mismatch. The executable Node replay is at `73031b5af314551d1fdb74bd11b4bab83d760e48`. DSPy, GEPA and ACE themselves were assessed for fit. None of those packages or optimization algorithms ran.

## Engineering constraint verification

The offline Z3 5.5.0 prototype verifies consequences of pre-bound typed evidence, linear physical and state-transition obligations, and competing hypotheses. It treats semantic ranking as a proposal boundary. Component, physical quantity, phase and operating condition must bind before a value enters the solver. An uncertain or conflicting model is not sufficient authorization. Solver witnesses and unsatisfiable cores remain receipts for the verifier, and Math.js remains the numerical execution path.

The independent rerun passed 100 checks: 19 authored, 20 generated with an independent Math.js interval endpoint oracle, 60 metamorphic, and one mixed-quantity expression rejection. The controls cover support and counterexamples, missing prerequisites, measured versus proposed values, incompatible contexts, competing hypotheses, and changing physical state. The evidence was already typed and canonical units were supplied. The test establishes a useful offline constraint oracle and improved independent testability. It leaves model extraction, live source authorization, nonlinear systems, and unseen end-to-end accuracy open. Keep the solver offline pending those gates. Workstream commit `30f925cb0b8b7120860ce8e9b01b336a5a8ad123`. [Z3 guide](https://microsoft.github.io/z3guide/)

## Observability and property tests

Adopt the receipt-to-OTLP JSON exporter in the offline evaluation tooling. It reuses the frozen scorecard, original receipts, and existing AgentRx artifact. It checks content commitments, exports only recorded stages, and marks placeholder timestamps as synthetic. Historical replay produced 448 spans across 120 separate traces, including all six observed engineering executions and zero invented conceptual engineering spans. No collector, external export, inference, or production tracing service was used. Existing AgentRx trajectory source and output stay unchanged.

Five focused tests passed locally, including all 64 stage-presence combinations and 128 seeded fast-check mutations of content that the exporter must omit. The tests also reject digests that do not match, duplicate trajectories, fabricated stage attribution, and oversized input. This establishes trace integrity and independent testability. Answer and safety accuracy require their own qualification. [OTLP specification](https://opentelemetry.io/docs/specs/otlp/) · [fast-check reproducibility](https://fast-check.dev/docs/introduction/why-property-based/)

## Architecture gate

Adopt the offline exporter, conformance probes, and independent property tests for evaluation. Keep the Z3 oracle, complementary safety rail, and separated applicability check as offline candidates. The replay fixtures establish respective component effects and one safety composition. A matched assembled run with qualified hazard interpretation, typed evidence binding, and stronger model outputs remains pending. Until then, the recorded component outcomes do not qualify the assembled runtime, and production remains frozen for architectural review.
