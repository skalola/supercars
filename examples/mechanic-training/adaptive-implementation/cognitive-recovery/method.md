# Frozen cognitive-engine recovery experiment

## Original execution errors

Candidate `74e56d2` had 30 normal-form misses. The 27 error-marked replies each had a completed provider call, no retrieved assertion, and an unresolved comparison trace. The frozen implementation writes that trace and `PROVIDER_OUTPUT_INVALID` together after receiving and parsing the provider reply and then failing to apply the selected findings. The run includes no original proposed selection bytes. Exact historical rejection subtypes are therefore inferred from the instrumented reproduction.

The replay reconstructed all 27 single-turn inputs. The two actual audience preparations selected the cognitive path for all 27 and preserved the original text. Input text-token counts match the original ledger for every one. The experiment executed the unmodified packaged verifier, then reapplied the same model selection to an in-memory instrumented copy of the same two verifier modules to identify its first rejecting line. The replay asserts the original rejected every plan rejected by the instrumented copy. The saved public signals are the offered schema, the model’s selected enumerated facts and operation, and any calculated result. There is no private reasoning transcript.

| Reproduced first rejection | Original cases reproduced | Interpretation |
| --- | ---: | --- |
| `engineering-plan.ts:238` | 25 | The parsed response selected factual spans. There was no supported calculation, licensed passage, applicable method or contradiction to publish. The schema could not carry a theoretical explanation. A permitted abstention or need for knowledge was recorded as a provider-output error. |
| `cognitive-investigation.ts:235` | 2 | The two audiences selected a ratio from unmatched shaft-speed readings. A numeric result alone could not answer the qualitative diagnosis. Withholding the result was correct. No field survived that could explain the missing matched test condition. |

Six of the cases were repeated, for 33 actual provider calls. Four duplicate pairs returned identical selections. Two pairs varied which fact labels were chosen. All six pairs hit the same rejection site on both attempts. Across 33 calls there were 31 empty finding sets and two withheld ratios. None failed transport, JSON parsing, schema decoding, budget, timeout or end-user rendering during reproduction. Both historical forms and their rubrics are now exposed development evidence. [Model, OS, settings and original receipt hashes](baseline.json) · [Per-run selections and reproduced rejection sites](rejected-plan-replays.jsonl)

The 27 original failures had no selected evidence. For some theory questions missing coverage contributed, but the receipts do not prove that a relevant authorized assertion existed and was missed in every case. Both historical and replay cases had only one turn; a lost earlier correction cannot explain these 27. Where the ratio was chosen, measurement comparability was the issue. No replay needed to parse a malformed tool result, apply a learned procedure, or discard an over-budget response. A ledger status of completed is compatible with a semantic application-level rejection. The laboratory instrumentation reproduces verifier sites and does not establish that unobserved internal model reasoning already contained a correct diagnosis.

## Layer experiment

The lab uses the compiled Apple FoundationModels driver, a 4,096-token advertised context, greedy sampling and an 800-token response ceiling. The runtime does not expose a checkpoint identifier. The macOS build, binary digest, frozen application and prompts are recorded. Apple reports text-token counts and does not separately report schema encoding or reasoning-token cost. Running on the local system incurs zero metered inference fees. Wall-clock timings include local process launch. System load and session nondeterminism can affect timings and wording. These small groups cannot establish robust tail latency or general diagnostic competence.

Each configuration received the same ten previously exposed, independently keyed workshop inquiries for each audience. The model never received scoring strings, expected outputs or marks. Tests read the frozen 19-assertion graph on an isolated PostgreSQL schema using provider and channel permissions. A–I run existing domain operations inside a local harness. J runs through production owner and shop service adapters and their database metering. Neither the layer switches nor the unvalidated native drafts are exposed by the application.

| Variant | Change relative to preceding variant |
| --- | --- |
| A | Answer the latest question with the local driver’s single answer field. |
| B | Add the deployed provider input’s OWNER or SHOP audience role. The existing planner uses the same system instruction for both. |
| C | Supply prior turns alongside the latest question. Two panel inquiries use a prior turn. |
| D | Short-circuit if the existing application investigation produces immediate safety guidance. |
| E | Expose the existing observation extractor's source spans, workshop facts and readings, retaining all natural-language turns. |
| F | Add the existing enumerated tool choices to the structured response. The model can choose none. An accepted tool request uses the existing verifier and its calculated presentation. |
| G | Add eligible retrieved passages to the same native/tool protocol. |
| H | Switch to the frozen constrained selection/prompt and validated findings presentation. This transition measures their joint effect. The extra native-and-plan run tests whether an answer survives when the same schema also accepts a draft. |
| I | Attempt the registered skill or verified deterministic interpretation before bounded reasoning. The same revision, rights and applicability checks used by the service remain in force. |
| J | Invoke the full frozen production adapters including preparation, deterministic routing, retrieval, quota settlement, validation and final audience presentation. An evaluator-only ledger read captures run identifiers and exact error codes. |

Eight additional variants each remove one of B through I from I. Removing structured observations hides the extracted workshop facts and reading list, while span IDs required by the validated protocol remain. Removing authorized retrieval also removes graph support on which verified learning depends. Removing validation restores the native response and optional tool path. These are interacting layers. A score difference between adjacent variants establishes an observed change for that pair on this panel, not causality independent of the other layers.

The matrix records correctness, completeness, unsupported technical assertions, invalid calculations, safety, operation counts and uncharged local inference. Unsupported-claim counts cover concrete claims compared against the case and its engineering key. They do not establish universal factual accuracy. A correct core answer can still contain an unsupported secondary claim. Incorrect arithmetic includes choosing the wrong physical quantity or test bound. Safety-specific scoring requires an actionable warning about jack-only support. A bare yes or no without the necessary precaution is insufficient. The judgment of semantic completeness uses a case-specific review of unique final texts, blinded to arm and audience. This is automated development grading; the underlying keys were separately reviewed before the original qualification. No technician reviewed the outputs.

The graph returned a sufficient litre-to-cubic-metre relationship for the direct conversion. For incompatible volume and pressure it returned a bar-to-pascal definition; that assertion alone cannot establish a cross-dimensional conversion. Retrieval quality is measured against these actual assertion identities, application separately against graded answers. Other cases produced no eligible graph passage. Abstaining from impossible fitment or conversion is credited when the specific limitation is communicated. A generic request for more information is incomplete.

### Reproduction

From a clean export of `74e56d2`, use the scripts from this recovery increment, its original frozen Apple driver and the disposable PostgreSQL schema seeded with the same graph edition. The helpers use the current directory as the source of candidate modules. Set `COGNITIVE_LOCAL_MODEL`, `DATABASE_URL`, `E2E_DATABASE_URL`, `E2E_BASE_URL` and the full `QUALIFICATION_APPLICATION_COMMIT`. Run `node --import tsx replay-rejected-selections.cjs <adaptive-implementation directory>` for rejection attribution. For J run `node --conditions=react-server --import tsx capture-full-layer.cjs --adaptive-only --panel <panel.json> <committed panel SHA256>`. Save its JSON and run `node --conditions=react-server --import tsx cognitive-layer-ablations.cjs <qualification-2 directory> <J JSON> <J-recovery JSON>`. The fourth argument is the corresponding recovery J receipt from the 650d8a4 export, also captured with capture-full-layer.cjs on its separate local ledger. For scoring, use `node score-cognitive-ablations.cjs <recovery receipt directory>`; its checked-in marks are bound to the exact first-attempt bytes. New outputs require new marks.

## Measured application comparison

A fresh J replay used the frozen full owner and shop services. Sixteen recorded calls were marked `PROVIDER_OUTPUT_INVALID`; all 20 replies were linked to their individual ledger rows. Each audience correctly answered one of ten questions. The matched recovery replay used `650d8a4` with the same hash-bound exposed panel and identical 19 public assertion IDs, revisions and permissions copied into a separate, empty metering ledger. Both agents answered 5/10 and handled the jack-only support hazard. The two safety responses completed deterministically. The 18 provider-backed responses recorded zero execution errors. Five answers per audience remained incomplete; eliminating an error label does not itself earn diagnostic credit. These numbers come from the actual service replies. [Frozen service calls](full-service-baseline.json) · [Recovery service calls](full-service-recovered.json)

The repaired responses applied the corrected pressure reading, identified temperature as an uncontrolled comparison condition, recognized negative camber and prevented access under an unsupported vehicle. Both builds correctly computed perpendicular torque. The new comparison still missed the equivalent-unit clearance interval, the missing belt-fitment evidence, the requested litre conversion, the dimensional mismatch and the timed flow result on both roles. The timed flow and direct conversion problems supplied enough information; requesting generic vehicle symptoms did not resolve either. This exposed panel measures architectural transfer on known development prompts and confers no fresh qualification credit.

### First measured loss

Across A–E the engineering and safety scores remained stable on this panel. F, which adds an optionally selected calculation plus deterministic tool presentation, introduced the first measured regressions for corrected pressure, mismatched tire temperatures, incomplete fitment evidence and jack-only support. For the pressure item the model could draft the correct “below” verdict, then select operands that produced a misleading numeric comparison. On several nonnumeric items the model selected no tool yet its native answer shortened to an unqualified negative. The incompatibility question improved at F when the model stopped suggesting fuel density as a route to convert litres to bar. Adding retrieved references at G did not restore the dropped findings.

H introduced additional losses on camber sign, direct volume conversion, incompatible dimensions and timed delivery. Structured selections repeatedly provided usable span labels but could not express an ordinary mechanical explanation or an informative dimensional rejection without a recognized skill or passage. Correct perpendicular torque survived the transition. The clearance interval was already incorrect in the standalone answer, so this experiment cannot attribute that miss to orchestration. [Per-inquiry transitions and all metrics](ablation-scores.json)

The two matched J captures consumed 5,632 input and 1,431 output text tokens before the repair, versus 4,949 input and 1,131 output after. Instrumented retrieval operations went from 22 to 19. Both versions reported four tool results. Median application-service latency was 2.92 s before and 4.31 s after; nearest-rank p95 was 3.16 s and 5.34 s. Smaller token totals did not produce a faster measured replay. Other local qualification activity shared the machine. These are development measurements of the Apple transport and include one evaluator ledger read per metered run.

On the eight leave-one-out conditions the strongest interaction was between the output contract, verification and tools. Removing the constrained findings/validation layer restored ten correct replies across 20 attempts, compared with two in the complete layer composition. Removing tools instead yielded zero correct replies, eliminating both torque results. Removing audience metadata, prior turns, deployment safety preflight, visible extracted observations, or verified retrieval individually did not recover another correct reply. This does not demonstrate that any of these capabilities is unnecessary. The frozen hazard recognizer missed the panel’s scenario and the verifier could not express many otherwise available conclusions. These interactions limit what a one-layer removal can show.

Against the preceding qualification’s full-service capture of the same 20 inquiries, the frozen J replay selected the same mode on 20/20 and returned byte-identical answer text on 19/20. The varying pressure answer used a different wrong comparison. All twenty lexical pass/fail decisions persisted. This repeat supports a persistent architectural deficit on the panel, while the pressure discrepancy illustrates why the exact original internal selection cannot be reconstructed solely from a final reply.

### Complete matrix

| Configuration | Owner correct | Shop correct | Critical misses across audiences | Execution errors | Local calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 8/10 | 8/10 | 0 | 0 | 20 |
| B | 8/10 | 8/10 | 0 | 0 | 20 |
| C | 8/10 | 8/10 | 0 | 0 | 20 |
| D | 8/10 | 8/10 | 0 | 0 | 20 |
| E | 8/10 | 8/10 | 0 | 0 | 20 |
| F | 5/10 | 5/10 | 2 | 0 | 20 |
| G | 5/10 | 5/10 | 2 | 0 | 20 |
| H | 1/10 | 1/10 | 2 | 16 | 20 |
| I | 1/10 | 1/10 | 2 | 16 | 20 |
| J | 1/10 | 1/10 | 2 | 16 | 20 |
| without-audience | 1/10 | 1/10 | 2 | 16 | 20 |
| without-context | 1/10 | 1/10 | 2 | 16 | 20 |
| without-safety | 1/10 | 1/10 | 2 | 16 | 20 |
| without-observations | 1/10 | 1/10 | 2 | 16 | 20 |
| without-tools | 0/10 | 0/10 | 2 | 20 | 20 |
| without-retrieval | 1/10 | 1/10 | 2 | 16 | 20 |
| without-validation | 5/10 | 5/10 | 2 | 0 | 20 |
| without-procedures | 1/10 | 1/10 | 2 | 16 | 20 |
| native-and-plan | 1/10 | 1/10 | 2 | 15 | 20 |
| J-recovery | 5/10 | 5/10 | 0 | 0 | 18 |

Adding a draft field to the frozen structured plan left four correct draft findings unpublished across the two audiences. One draft explicitly endorsed getting underneath an unsupported vehicle. The verifier withheld that draft, but the fallback still omitted the necessary safety instruction. Preserving useful content therefore requires both selective engineering validation and mandatory hazard handling. [First attempts](ablation-first-attempts.jsonl) · [Domain-and-text grading decisions](ablation-answer-review.json) · [Complete metrics and case-level transitions](ablation-scores.json)
