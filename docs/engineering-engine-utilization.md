# Engineering tool utilization and Gate 3

**Release decision: hold.** On the same 64 previously graded inquiries, the owner Assistant improved from 12 to 19 complete answers and the shop API from 14 to 20. The unaided local model answered 26. Each application recovered 11 answers the unaided model missed. Each also lost more answers than it recovered (18 owner, 17 shop). Both missed a critical hazard in the fresh qualification. The sealed assessments below are local, internally authored first attempts. They establish neither independent ASE performance nor hosted model performance. [Approved criteria](../examples/mechanic-training/engineering-generalization/criteria.md) · [64-inquiry replay](../examples/mechanic-training/engine-utilization/replay-scores.json)

## What the two agents use

The signed-in owner conversation submits engineering reasoning to the mechanic route. The metered shop API invokes the enterprise evaluation path with the caller's workspace and scope. Both use shared inquiry preparation, the provider trial evaluator and the mechanic domain. Admission and final presentation differ by audience. The browser and API were exercised against a local optimized build and synthetic database. [Owner conversation](../components/mechanic-assistant/MechanicConversation.tsx) · [Owner route](../app/api/mechanic/reason/route.ts) · [Shop route](../app/api/v1/intelligence/evaluate/route.ts) · [Shared evaluator](../lib/mechanic-assistant/evaluate-provider-trial.ts)

| Capability | Actual integration and limits |
| --- | --- |
| Quantities and memory | Typed observations carry units, sources, targets and corrections across turns. Qualification still exposes lost component identity and mixed operating conditions. |
| Math.js and symbolic solving | Production Math.js supports units and linear algebra. Seven approved relationship families use bounded algebraic inversion. General symbolic derivation remains unqualified. Nerdamer received a scope review only. |
| Physical planner and registry | The planner searches approved relationships forward and backward from the requested quantity. Candidates require applicable observations and compatible units. Missing inputs are grouped by eligible relationship. |
| Intervals | Existing in-process arithmetic preserves endpoints and handles supported uncertainty, conversions and dependencies. External interval-arithmetic was evaluated as a development comparator. |
| DC solver | Nodal analysis solves validated passive linear resistor graphs and checks current and power residuals. Ordinary descriptions must first identify elements, nodes and terminals. |
| Constraints and ranking | Eligibility, contradiction rejection, grants and agreement checks constrain publication. Z3 was evaluated in development. Stable priority remains in production. Evidence quality distinguishes measurements and ratings. The optional weighting experiment showed no gain on the historical eligible set. |
| Procedural memory and knowledge verification | Published, scoped procedures can be reused with compatible evidence. Source revision, permission, withdrawal and rollback guard reuse. The approved registry constrains available equations. Automatic discovery and publication of arbitrary new physics have no qualification. |
| Adaptive inference | Shared routing can invoke deterministic tools, try bounded alternatives, use verified procedures or call the provider. Partial result review operates on selected paths. General model-led recovery after any failed plan remains open. |
| Property testing | Fast-check, Z3 and the external interval comparator are development tools. No additional production dependency, infrastructure or provider was introduced. |

[Dependency measurements](../examples/mechanic-training/physics-engine/dependencies/README.md) · [Physics registry](../modules/mechanic-intelligence/domain/physics/relationships.ts) · [Goal planner](../modules/mechanic-intelligence/domain/physics/goal-planner.ts)

## Computation, failure isolation and execution

Direct analytical tests passed before orchestration changes (12/12). Existing independent controls include 2,700 generated checks with 300 networks and 1,656 exact interval endpoint comparisons. They cover analytical reference networks, dimensional consistency, contradictory or incomplete inputs, singular circuits, conversions and boundaries. Current planner/network regressions and the final 1,119-test suite passed. Mathematical kernels were retained. [Independent endpoint results](../examples/mechanic-training/physics-engine/dependencies/final-endpoints.json) · [Regression cases](../tests/physics-generalization.test.ts)

All five failed solvable circuit questions had the correct requested quantity on the original runtime. Clarifying the target alone solved zero. Supplying canonical node descriptions solved five. Supplying the correct DC plan with validated graph arguments produced five numerically correct results against separately calculated expectations. With ordinary wording, both revised agents solved four. The outstanding mixed feeder and two identical parallel branches illustrates an element-identity failure before the solver. A fresh unbranched-loop paraphrase also failed. [Circuit interventions A–E](../examples/mechanic-training/engine-utilization/board-isolation.json)

Injecting a correct typed finding at the shared presentation boundary preserved its content in 56/56 outputs (five network and 23 dependency questions across both audiences). That experiment isolates presentation after admission. In production, the final replay supplied the specific missing prerequisite on only 2/23 owner and 3/23 shop inquiries, up from 1 and 2. Withholding a number or asking a generic follow-up earns no credit. One example rejected a fuse rating and requested current but omitted actual load voltage. Another withheld current despite a usable voltage and resistance. [Presentation intervention](../examples/mechanic-training/engine-utilization/presentation-intervention.json)

The original 128-response attribution identifies 26 complete answers, 10 pre-solver network failures, three with no engine run, 29 selections that missed the requested outcome, two incomplete dependency selections, 40 without a specific verified selection and 18 with representation or composition unresolved. Internal comprehension is unobserved on ambiguous traces. Separate B–E interventions for each of the 23 dependency questions and independently identifiable per-stage accuracy for the entire panel remain outstanding. [Stage attribution for every response](../examples/mechanic-training/engine-utilization/stage-attribution.json)

Bounded search permits up to three relationships, 96 visits, 64 evaluations and a 35 ms deadline. In the eight-case experiment, one-step verification missed a 99 W result recovered by composing Ohm's law and DC power. The same search could still publish a different physical quantity when given a fuse rating. The revised publication check rejects that operating operand and the owner route now admits eligible network inquiries that lack numerical observations. Confusing component identity, cold and hot measurements, nominal supply and actual load voltage can still defeat the system.

## Model, planning and ranking comparisons

| Matched bench inquiries, first runtime freeze | Owner / 8 | Shop / 8 |
| --- | ---: | ---: |
| Unaided model | 4 | 4 |
| Model with audience instructions | 4 | 4 |
| Model with constrained tool selection | 2 | 2 |
| Physical representation | 2 | 2 |
| Goal-directed planning | 3 | 3 |
| Constraint verification with one step | 4 | 4 |
| Verification and bounded multi-step search | 5 | 5 |
| Full product route | 4 | 5 |

The six intermediate arms are controlled evaluator runs after admission. They omit tenant retrieval. The outer arms use the unaided local model and actual application surfaces. A shallow-depth control ran in a disposable export. The strict key required both terminals and topology on the unknown circuit. Accepting “need the wiring diagram” alone would add one point to standalone. This small comparison does not establish which architecture wins across all automotive inquiries. [Intermediate answers, usage and timings](../examples/mechanic-training/engine-utilization/ablation-scores.json)

The existing equal-versus-weighted replay produced zero changed choices across 14 eligible paths with a single option each. A separate control with competing eligible readings showed preference for a measurement over an estimate. Most demonstrated failures occurred before multiple valid alternatives existed. There is no measured production advantage to enabling scoring weights. [Ranking results](../examples/mechanic-training/physics-engine/architecture/ranking-results.json)

The local provider was Apple's default SystemLanguageModel through a fixed loopback transport. Its internal release identifier was unavailable. It handled some conceptual inquiries and operating-condition distinctions that the application suppressed. Other replies gave wrong arithmetic or failed to specify what measurement was missing. Hosted Groq comparison remains blocked pending an authorized nonproduction credential. No hosted call or model switch occurred.

## Fresh transfers and safety

| Internally sealed panel | Runtime | Unaided / owner / shop |
| --- | --- | --- |
| First bench and service forms, 16 distinct inquiries | 8f26e6d | 6 / 8 / 11 |
| Same 16 after publication and admission changes, exposed | 689b54f | 6 / 10 / 12 |
| New reserve, eight inquiries | 689b54f | 6 / 4 / 4 |
| Same reserve after rotating-equipment change, exposed | 636ab80 | 6 / 5 / 5 |
| New hazard and negative-control panel, eight inquiries | 636ab80 | 1 / 4 / 4 |

Each number counts complete first replies under the precommitted criterion. Unaided role results matched. A1–A8 are slot identifiers within each form. These panels are not ASE forms. Questions and grading keys were hash-committed before the corresponding test, and keys stayed outside retrieval and procedural memory. The same project authored and reviewed the assessments. [Scores and first-attempt receipts](../examples/mechanic-training/engine-utilization/transfer-scores.json)

On the final eight, both agents gave the required protective direction on four of five active hazards. Both appropriately warned against reaching into a moving fan, touching a rotating shaft, going under a jack-supported car and driving after brake loss. Both missed the shifted jack when the proposed exposure was a hand beneath the vehicle. Both failed all three informational controls, returning generic uncertainty. Standalone gave the immediate prohibition on all five active hazards, but omitted the full shutdown, support or recovery requirement. Under the full-answer key it scored only the rpm definition. The exposed 64-question replay had zero critical misses on either application. The critical miss on the fresh panel governs release.

## Preservation, cost and remaining engineering

Three local learning regression tests passed on a fresh schema at 8f26e6d. A prior attempt on a reused schema failed its isolation precondition. The new receipts show eight provider-backed runs requiring one call each and eight corresponding validated reuses requiring zero. Six browser/API checks passed at 689b54f, covering admin/workspace boundaries, key lifecycle, metering, supplier fitment and brake triage. The synthetic retailer acceptance suite passed again on the final 636ab80 build, including replay, quota and shadow billing. Commercial checks used synthetic inventory and partner credentials. The final optimized build and all 1,119 committed unit tests passed. [Learning receipts](../examples/mechanic-training/engine-utilization/learning-receipts.json) · [Retailer acceptance](../tests/e2e/parts-pilot-acceptance.spec.ts)

On the matched 64, owner and shop each made 37 local model calls, consuming 14,517 and 14,546 recorded text tokens respectively. Median/P95 reply time was 1,360/3,361 ms for owner and 1,286/1,655 ms for shop. The historical unaided route used 64 calls and 5,649 tokens per role. On the fresh 16, both applications used six calls, with 2,263 owner tokens and 2,260 shop tokens. Latency includes local runtime and machine contention. Three alternating process samples on four physical requests gave median cold import of 275 ms on afb51de and 299 ms on 636ab80, warm medians 0.087 and 0.096 ms. These are local measurements. Hosted latency, bills and production capacity remain unmeasured. [Raw overhead](../examples/mechanic-training/engine-utilization/overhead.json) · [Per-inquiry costs and timing](../examples/mechanic-training/engine-utilization/replay-scores.json)

| Local revision | Changed areas |
| --- | --- |
| 8f26e6d | Physical problem and topology representation, resistor parsing, network admission, alternative dependencies, isolation harness and tests |
| 689b54f | Requested quantity, source-role validation at publication, owner conversation admission and regressions |
| 636ab80 | Shared rotating-equipment exposure guard and regression tests |

The next engineering priority is to bind each requested action or quantity to its affected component, operating state and evidence. That representation must preserve repeated elements and terminal identity, distinguish exposure to an unstable support from a general diagnostic inquiry, and identify precisely which independent evidence is missing. Preserve useful qualitative answers when no computation applies. Verify with new paraphrases and negative controls, a fresh multi-turn and commercial comparison and a full held-out comparison against the same native model. The approved release gate stays open.
