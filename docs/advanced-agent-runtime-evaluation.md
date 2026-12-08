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

## Shared observation repair and runtime evaluation

The original 5:1 inquiry had supplied two operands. The extractor recognized rpm but discarded colon notation because it lacked a unit suffix. Commit 2bc888d preserves a locally declared reduction as a dimensionless observation with its own source span. The shared calculation binds the measured shaft and selects multiplication or division from the requested shaft. Negative controls cover unrelated colon notation, a zero denominator, uncertain engagement, slip and a reading on the wrong shaft.

| Development run | Shop | Owner | Interpretation |
|---|---:|---:|---|
| First application test on 2bc888d | 6/9 | 6/9 | Both routes answered the original question (500 rpm) and two new forward/reverse reductions (1,350 and 810 rpm). Three other problems failed. |
| Same nine after observation repairs on 7a3e22a | 9/9 | 9/9 | Replay. Includes ordered temperature changes, an invalid measuring connection and a simultaneous component exchange. |
| Subsequent eight-question panel on 7a3e22a | 6/8 | 6/8 | New panel containing a mix of new inquiries and existing concepts. The slippery clutch received generic guidance. A single resistor was treated as an unknown network. |
| Same eight on 128e5f2 | 8/8 | 8/8 | Replay. Both paths explained the slip limitation and computed 12 V from the branch's current and resistance. |

The standalone Apple model, the same model with SDK tool feedback, and the same loop with verified finalization answered four identical calculation/prerequisite inquiries. Each used the installed local model through an experimental structured-output adapter. The SDK executed SupercarDash's real calculation function. The constrained model decision was translated into an SDK tool call. This exercise establishes neither native Groq tool selection nor hosted latency.

| Arm | Complete replies | Model calls | Reported input/output text tokens | Total elapsed time |
|---|---:|---:|---:|---:|
| Standalone | 2/4 | 4 | 420 | 4.12 s |
| Tool feedback | 3/4 | 7 | 1,227 | 4.10 s |
| Tool feedback with operand validation and finalization | 4/4 | 7 | 1,251 | 8.08 s |

The ordinary tool loop gave a correct 27 W despite supplying the operands in the wrong order, then invented 1,600 W when only current was known. The verified loop recovered the order using dimensional compatibility. On the incomplete inquiry it requested voltage across the same device. All three arms used zero provider fees. The four synthetic inquiries were visible during prototype iteration. They justify testing the mechanism on a larger independent sample before adoption. Structured-generation schema tokens are additional to the text-token counts.

The broader 16-inquiry development replay still misses vibration event frequency, fresh versus residual leak evidence, and machining direction versus a discard limit. Applying the full written criterion also requires limiting a bore measurement comparison to the sampled height. The numerical difference alone earns no credit. A single small-panel score cannot establish sealed eligibility, general adaptive strategy publication or commercial readiness.

[Actual answers, frozen development criteria, run identifiers and model/tool receipts](../examples/mechanic-training/ase-model-based/acceleration/ratio-runtime-development.json.gz)

## Hosted comparison and strategy reuse

On candidate 128e5f2, the Groq Free project served openai/gpt-oss-20b on the real shop and owner application paths. Eight development inquiries were selected from the existing 16-question replay to span A1–A8 and exercise inference. Under the same complete-answer criteria the local app earned 5/8 per role and the hosted app earned 4/8 per role. Standalone Groq earned 5/8. The hosted application made five provider calls per role, totaling 3,407 tokens for owner and 3,358 for shop. Summed reply latency was 4.51 s and 1.91 s respectively, excluding rate-limit waits. Local app text-token receipts were 1,909 and 1,893 respectively; local text accounting omits structured-generation overhead. Requests used synthetic data. Hosted testing incurred no provider fee on the Free plan.

Both hosted application roles and standalone Groq called negative camber toe-in. Standalone Groq correctly computed the 80 Hz event frequency and incorrectly blamed an injector after two components were swapped together. The app correctly rejected attribution on the joint swap but could not produce the event frequency. An isolated provider comparison cannot qualify production routing.

Commit e4d7031 fixes strategy applicability when two equations share a known measurement as well as an unknown intermediate. A freely constructed electrical power procedure was verified against a separate resistor example and published to the existing local symbolic registry. On a defogger and injector coil, both audiences reused the verified sequence, recomputed the expected values (80 W and 1 W), and obtained the same values without reuse after removal from the experiment registry. This is synthetic computational strategy reuse. It establishes neither autonomous learning from real repair outcomes nor general cross-system diagnostic strategy reuse.

A fresh first-attempt application panel on e4d7031 gave **5/8 for both roles**. Both solved the new ratio problems, 1,840 rpm forward and 900 rpm in reverse. Both mislocalized cylinder test air at the tailpipe to a manifold/pipe defect. The repository already has a cylinder-leak path reference for exhaust valve sealing. Both also omitted the controlled comparison for a transient shimmy and the drum-specific service limit. Build passed using the local fixture database; 1,170 tests passed, one skipped. Gate stays closed.

[Hosted and standalone replies, first-attempt criteria and symbolic reuse receipts](../examples/mechanic-training/ase-model-based/acceleration/runtime-hosted-and-transfer.json.gz)

## Workstream A decision on the foundational engine

Retain the existing shared runtime for the owner assistant and shop API. Reject adoption of the tested SDK adapter and its first-finding finalizer. The custom runtime answered more complete objectives with fewer model calls. This comparison supports an implementation decision for this repository. It does not isolate the effect of the framework itself.

The ten new development inquiries span A1–A8. Each had the same grading criterion across arms. The application ran at release commit `8a3ff9a` through its local owner browser and authenticated shop endpoint. The two SDK arms used the same local Apple model, published development knowledge and shared safety and calculation functions. They used constrained model output adapted into SDK tool events, with a narrower tool surface than the application. No hosted inference charges were incurred. Only the two SDK arms share the same timing boundary. Their text-token counts exclude schema overhead, so use them as directional measurements.

| Path | Fully correct | Model calls | Recorded text tokens | Median elapsed |
| --- | ---: | ---: | ---: | ---: |
| Owner assistant | 5/10 | 5 | 1,913 | 1,028 ms |
| Shop API | 5/10 | 5 | 1,906 | 380 ms |
| SDK with tool feedback | 3/10 | 24 | 4,336 | 1,487 ms |
| SDK with verified finalization | 4/10 | 24 | 4,337 | 1,482 ms |

All four paths returned ten responses and correctly stopped access under a jack-supported vehicle. One safety inquiry cannot qualify safety generally. Both application paths passed command versus response, reduction ratio, composed power, missing operating current and underbody safety. Both missed the late-intake-closing mechanism, the confounded wheel/spacer swap, rotor-specific service evidence, a corrected temperature and two contradictory measurements. The last failure matters especially: valid arithmetic produced an invalid diagnostic conclusion. The SDK finalizer improved the missing-current answer by preserving the finding's explanation. A generic refusal received no credit where the inquiry required a specific unresolved dependency. The raw SDK's rotor response declined machining but omitted the required next evidence.

The panel was internally authored, with the grading key committed by hash before execution. These results are development evidence. The sealed qualification forms remain unused in this experiment. The panel, per-inquiry responses, grading decisions and commitments are in `examples/mechanic-training/runtime-a/`. The adapted SDK runner is in `scripts/mechanic-transfer/runtime-lab/compare-workstream-a.mts`.

Workstream A remains open. The shared provider still nominates a plan, and a tool finding alone cannot establish that the user's objective was satisfied. A3 must verify remaining dependencies and conflicting observations, use structured feedback to recover within existing budgets, and demonstrate objective-based stopping on fresh inquiries through both application entry points. Native hosted Groq comparison and a tool-surface-matched framework comparison remain unverified.
