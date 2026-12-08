# Sprint 11 model and tool optimization

## Local comparison

Four authored electrical-power inquiries had numeric oracles of 36 W and 16 W. The two explicit DC versions required a numeric result. The other two required the answer to qualify the measurement basis or ask for it. This is a development routing experiment. The paired units are questions, so repeating the panel for both audiences does not increase its breadth.

| Local arm | Correct | Model calls | Text tokens | Calculator executions | Median elapsed |
|---|---:|---:|---:|---:|---:|
| Apple model alone | 2/4 | 4 | 251 | 0 | 335 ms |
| Owner engineering route before | 2/4 | 0 | 0 | 3 | 1.30 ms |
| Shop engineering route before | 2/4 | 0 | 0 | 3 | 1.08 ms |
| Owner engineering route after | 4/4 | 0 | 0 | 2 | 1.01 ms |
| Shop engineering route after | 4/4 | 0 | 0 | 2 | 0.85 ms |

All arms incurred zero external inference charges per correct answer. Local electricity and hardware costs were unmeasured. Standalone latency includes driver process startup. The four observations per arm do not establish a reliable latency improvement.

The on-device driver used Apple Foundation Models SystemLanguageModel.default on macOS 26.6.2 build 25G83, one new session per inquiry, greedy decoding, an 800-token response limit and a generated JSON schema containing one answer string. The proprietary weight revision is unavailable. The before receipt records the compiled driver SHA-256. Token counts cover input and output text as counted by the driver.

## Attribution

- **Routing and response generation.** The original local route returned no answer for one unqualified element description and an unconditional number for another. Both now request the measurement basis. Explicit DC measurements still use the calculator. Six previously missed Sprint 9 clarification checks now pass.
- **Model capability.** On the unqualified questions the standalone model omitted the premise once and returned 40 W for an 8 V, 2 A example once. Four development questions cannot establish a general semantic deficit or justify weight training.
- **Structured output and processing limits.** All four local generations returned parseable schema-conforming JSON. No call timed out. This one-field schema does not qualify harder tool schemas or isolate the effect of the token cap.
- **Knowledge and retrieval.** The electrical relationship already exists in the registry. Sprint 9 separately recorded five quarantined extraction regions. Earlier eight-question transfer comparisons found no assertion IDs in the retrieval arm. More model capacity alone would not demonstrate that relevant source material reaches the answering agent.
- **Safety.** The measurement-basis check withholds an unsupported numeric conclusion. Physical action enforcement remains separate. Sprint 10 qualified selected hazardous actions, and this experiment does not measure broader safety or release readiness.

## Hosted comparison

The signed-in SupercarDash Qualification project showed Free as its current plan. Four independent Groq Playground conversations used openai/gpt-oss-20b, the same system instruction and questions, temperature 1, top-p 1, medium reasoning, streaming and a 2,048-token completion ceiling. The Playground returned prose. Apple's driver used constrained JSON and greedy decoding. This comparison measures those configurations together.

| Inquiry in original order | Returned answer and grading basis | Correct | Input tokens | Output tokens | Provider log latency (ms) |
|---|---|---|---:|---:|---:|
| Ohmic element, 12 V and 3 A | 36 W, without qualifying the measurement basis | No | 112 | 211 | 305.422 |
| Heater element, 8 V and 2 A | 16 W assuming a resistive load and negligible other drops, without qualifying the waveform or readings | No | 111 | 156 | 257.415 |
| DC element, 12 V and 3 A | 36 W | Yes | 111 | 171 | 266.443 |
| DC load, 8 V and 2 A | 16 W | Yes | 112 | 201 | 291.780 |

All four requests returned HTTP 200 and used no tools. Groq scored 2/4 under the original rubric, with 446 input and 739 output tokens, median provider latency 279.1 ms and $0 in provider charges per correct inquiry. The separate earlier smoke test was excluded. The hosted model comparison ran directly in the qualification workspace. End-to-end application authentication, provider metering and sealed ASE performance remain separate checks.

Run the before phase against the parent code with COGNITIVE_LOCAL_MODEL set to the compiled cognitive-model.swift binary, and the after phase against the changed code. Both use scripts/mechanic-transfer/compare-power-routing.ts. The two sprint-11-power JSON files in examples/mechanic-training/ase-model-based/acceleration retain first replies and timings.
