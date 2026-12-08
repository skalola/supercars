# Automotive agent runtime experiments

December 7, 2026. Application candidate 0ac9495. These are local development experiments. The model, adapter and application are separate experimental subjects.

## Application capability audit

| Capability | Status | Runtime evidence and qualification boundary |
|---|---|---|
| Native model tool calling | Partial | The Groq parts adapter forces a single named inspect_parts_evidence call and validates its arguments. Mechanic selection uses constrained nominations. An autonomous mechanic tool loop across the catalog is unqualified. |
| Multi-step execution and tool-result feedback | Partial | The parts adapter executes the inspection and can pass the result to a second mechanic check. The protocol experiment below verifies feedback independently of model judgment. |
| Dynamic planning | Implemented with limited qualification | planPhysicalGoal composes engineering relations with bound, dimensioned operands. It cannot plan against operands the input stage never supplies. |
| Bounded replanning | Partial | network-hypotheses filters alternatives against node measurements and selects a separating observation. Arbitrary cross-system replanning remains open. |
| Structured tool contracts | Partial | The Groq adapter rejects unknown properties and invalid tool plans. The engineering contracts have different interfaces. A complete discoverable, permission-filtered schema catalog remains open. |
| Persistent working state | Partial | Application state and correction-aware observations survive supported investigation flows. The native model retention experiment below covered two turns in one session. |
| Context management | Underperforming | prepareCognitiveSelection bounds workshop facts to six, questions to two and assigns evidence identifiers. The A3 failure below lost an operand before model selection. |
| Dynamic tool availability | Partial | eligibleMethods constructs input-dependent candidates. No evidence that all inventoried tools are discoverable and used through both routes. |
| Model routing | Partial | Deterministic findings can complete before inference. Bounded Groq and a local evaluation adapter exist. No qualified stronger-model escalation and verifier tier. |
| Mandatory guardrails | Qualified for tested cases | Mandatory owner, shop and outbound safety controls passed. The A4 application check stopped access under a vehicle supported only by a jack. |
| Execution tracing | Partial | The A3 receipts identify observations, retrieval count, nomination, execution class, usage and final status. Deterministic paths do not all produce equivalent receipts. |
| Automated evaluation | Qualified for capture and replay | Both authenticated application paths captured 124 replies across four completed development cohorts. Some explanatory answers require rubric inspection. |
| Automated prompt optimization | Offline prototype | DSPy selected a four-example configuration on separate development data. Production has no qualified auto-optimization. |

## Model and runtime findings

The local transport uses Apple's SystemLanguageModel.default on macOS 26.6.2 (25G83). The framework interface identifies FoundationModels 1.5.2. A checkpoint revision is unavailable from this probe. The hosted adapter defaults to openai/gpt-oss-20b on Groq, subject to GROQ_MODEL. No hosted model call was made in these new experiments.

An actual native Apple tool call retrieved a fixture identifier. A second turn retained both the identifier and a corrected pressure. Measured context capacity was 4,096 tokens, tool schema 85, instruction text 24, first prompt 36 and completed transcript 231. Elapsed time was 1,593 ms. This is one successful trial. Those individual counts do not measure evidence consumption in production.

In an isolated install, AI SDK 6.0.343 and the Groq adapter 3.0.86 sent native tool messages through a scripted transport. A real SupercarDash conversion tool returned 300,000 Pa for 300 kPa. A dimension mismatch returned structured failure. Feedback reached the second request in both cases. A deliberately repeating response stopped after two executions, still requesting a tool. A stop condition alone cannot establish task completion. All three runs passed their protocol assertions. Timings of 30, 1 and 1 ms exclude inference. No external calls or production dependencies were required.

Retain the custom runtime pending a matched live-model comparison. The SDK can replace wire parsing and step management, but still requires our budgets, authority checks, evidence interpretation and completion criteria. LangGraph checkpointing is a candidate if replay and resumable cross-system investigation prove inadequate. Mastra workflows and OpenAI Agents are references only. No comparative performance measurement was made for those libraries. [AI SDK loop control](https://ai-sdk.dev/docs/agents/loop-control) · [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/overview) · [Mastra](https://mastra.ai/docs/workflows/overview) · [OpenAI Agents](https://openai.github.io/openai-agents-js/)

## Optimization and development results

DSPy 2.6.27 LabeledFewShot supplied demonstrations to the same local structured generator. Eight training examples, four development inquiries and eight validation inquiries were separate. Programs with zero, four and eight demonstrations scored 2/4, 3/4 and 3/4 using 289, 700 and 1,088 reported text tokens respectively across development. Four demonstrations won the prespecified cost tie-break and scored 6/8 on validation against 4/8 for the baseline. This measures next-operation classification across four labels. A broader independently sourced validation and end-to-end score are required before adoption. [Raw optimization results](../examples/mechanic-training/ase-model-based/acceleration/runtime-dspy-development.json)

On the eight-item application replay, both roles earned one point each in A1, A2, A4, A5, A6, A7 and A8, and zero in A3. Total 7/8 each. Each role used one local inference call and 405 reported tokens across eight inquiries. The failed A3 response consumed all of those tokens. The trace retained 2,500 rpm but omitted the supplied 5:1 reduction, retrieved no passage and nominated no calculation. The prerequisite was present in the inquiry. This is evidence of an observation representation failure ahead of inference. Rerunning a more expensive model with identical structured operands would leave the missing ratio unresolved.

[Development receipts and criteria](../examples/mechanic-training/ase-model-based/acceleration/runtime-development-0ac.json.gz) · [Prior matched ablations, lifecycle measurements and safety qualification](ase-model-based-intelligence.md)

## Release decision

Keep Vercel on hold. Both 365-inquiry forms remain sealed. Broad development eligibility, hosted comparisons on this candidate, end-to-end tier routing, general tool feedback and recovery, held-out cross-system strategy publication and reuse, and commercial latency/cost qualification remain outstanding. Local inference incurred zero provider fees. Local latency, token counts and simulated SDK timings do not establish hosted commercial unit economics.
