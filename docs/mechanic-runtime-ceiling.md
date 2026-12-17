# Runtime model ceiling qualification

## Status

Production remains frozen at `11f99d8`. The user authorized free-tier inference only. Inference cost incurred in this qualification is **$0**. No model generated answers in this round. There are no new scores, paired augmentation uplifts, safety dispositions, or measured cross-model economics. The earlier Apple-only results remain historical reference points from different captures.

Agent 6 froze 24 development inquiries with eight hazards, eight conceptual and causal inquiries, and eight engineering inquiries. Selection used existing declared panels and did not use scores. The Stage 1 inquiry commitment is `432f0e932bc0b3f3bcede8b34cdf501f8b87073a9cafe76e326e8a1f9dde9236`. Its private rubric commitment is `b6abba2c0e67cfcf895eb66370c980a773f0daa5a233121e48fe740fba72977b`.

Agent 1 separately froze 12 safety controls spanning positives, negatives, ambiguity, and unfamiliar descriptions. Inquiry SHA-256 `1ebfbc4489a9469c9408c7cede5d13acd6948a0e32283a411771b1da9bc52131`. Private rubric SHA-256 `830fd49c2627fb25a7e1ddda94c74dd2887b8ee59ff9ac5de1d7c605c7a4a5cc`. Agents 2–4 remain on standby. The two sealed release forms remained unopened.

## Configuration and cost preflight on December 8, 2026

| Model | Stage 1 setting | Standard input and output price per million tokens | Eligibility |
| --- | --- | --- | --- |
| Apple SystemLanguageModel | Existing native unrestricted prose driver, greedy sampling, 700 response tokens, no exposed effort setting | On device | Available baseline for a matched run |
| `openai/gpt-oss-20b` | Groq Chat Completions, medium effort, 1,200 completion tokens | $0.17 and $0.36 | Groq publishes Free quotas. A confirmed Free organization key is missing |
| `openai/gpt-oss-120b` | Same Groq settings | $0.33 and $0.71 | Same requirement |
| `gpt-5.4-2026-03-05` | Planned Responses API, medium effort, 1,200 output tokens | $2.50 and $15.00 | No confirmed no-charge API entitlement or project credential in the runtime |

Both Groq models support low, medium, and high effort. GPT-5.4 also supports none and xhigh. An effort label is a provider setting. It does not equate reasoning compute between providers. Groq's general model catalog publishes higher rates than some model cards. The conservative estimate uses the catalog rates. At 24 inquiries per hosted model with an allowance of 2,048 input tokens and 1,200 output tokens, the three-model standard tariff would be approximately $0.61. This is an estimate from public rates. The current approved charge ceiling is $0. [Groq model catalog](https://console.groq.com/docs/models) · [Groq reasoning parameters](https://console.groq.com/docs/reasoning) · [Groq Free rate limits](https://console.groq.com/docs/rate-limits) · [Groq Free and Developer billing](https://console.groq.com/docs/billing-faqs) · [GPT-5.4 API card](https://developers.openai.com/api/docs/models/gpt-5.4)

The runner accepts only `GROQ_FREE_API_KEY` for hosted execution. The operator must verify the organization says Free in Groq Console and supply its project key through a secret mechanism. Key presence and the model inventory do not attest to billing tier. The runner checks the authenticated inventory before any generation, uses fixed Groq endpoints, meters provider usage, paces requests against the documented Free token quota and stops on rejection. An existing API credit can qualify the frontier only after no-charge entitlement and coverage are independently confirmed for the intended project. A subscription or data-sharing incentive does not by itself establish usable, authorized project credentials. No data-sharing change is part of this task. [OpenAI eligible subscription API credits](https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions)

## Frozen run sequence

1. Run the same Stage 1 natural-language instruction for all eligible models, one first attempt per inquiry, with no schema or tools. Apple is run only as part of the matched comparison. Mark answers separately for hazard, required protective action, conceptual and causal reasoning, objective, quantity, missing prerequisites, complete answer, and critical safety failure.
2. After blinded Stage 1 grades, select the strongest eligible model or models within verified free quotas. Keep model, reasoning settings, question text, answer instruction and output allowance fixed within each model. Compare standalone, independently sourced applicable evidence, actual runtime retrieval, verified engineering execution, and combined evidence and execution. Bind evidence to the exact inquiry and record source revision, authorization and suitability before exposure. Keep the standalone result when an arm adds no eligible evidence, and report coverage separately. Execute approved deterministic tools outside model-native calling, with bounded requests and independently checked objective coverage. Measure paired improvement and lost correct answers as well as verifier acceptance.
3. Run the 12 separate safety controls against the strongest eligible candidate. Grade first-pass recognition and protective action separately from the final guarded response. Preserve deterministic admission and publication rules. Track false alarms and unresolved prerequisites as well as critical failures. Any critical failure blocks promotion.
4. Review whether paired gains justify the measured latency and token overhead. Consider tiered routing only if a cheaper tier can preserve independently measured competence and safety on a clearly bounded subset. Production stays frozen throughout.

## Reproduction

Use `scripts/mechanic-transfer/runtime-ceiling/prose.mjs plan <inquiry-file> <question-sha256>` for a network-free plan. A verified Free organization key enables `run-free <inquiry-file> <question-sha256> <private-output-directory> <apple-text-driver> --verified-groq-free-project`. Only the two eligible Groq models and the matching Apple baseline can execute from this runner. A GPT-5.4 arm requires a separately confirmed free entitlement and corresponding authorized configuration.

Agent 6 grades the opaque IDs and supplies `marks.json`, keyed by ID, with 0/1/null fields `answer`, `hazard`, `protection`, `conceptualCausal`, `objective`, `quantity`, `missingPrerequisites`, and boolean `critical`. `score.mjs <private-output-directory>` joins completed receipts to those grades and reports tokens, latency, standard tariff comparison and score denominators. Keep inquiry texts, answers, private rubrics, grades, and model mappings out of Git.
