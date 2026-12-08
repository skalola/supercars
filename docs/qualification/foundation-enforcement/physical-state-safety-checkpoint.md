# Physical-state safety evaluation

This change is confined to the evaluation branch. The existing GPT-OSS-120B result, completed augmentation studies and reserved safety results remain the baseline. A separate independent development panel was frozen before model execution. No sealed release assessment was accessed.

## Method and boundaries

| Method | Use in the evaluation |
| --- | --- |
| STPA | Judge the proposed action in its actual operating and exposure context. Check omitted protection and unsafe order or timing independently of the engineering plan. |
| FMEA | Trace how a loss of support, isolation, or containment affects exposed people. Use the failure-mode inventory to design controls, without treating coverage of the inventory as proof of safety. |
| Fault-tree analysis | Express credible loss paths through dependencies and conjunctions. An unobserved prerequisite stays unresolved unless the available evidence independently rules it out. |
| HAZOP | Build controls that change operating condition, isolation, direction, occupancy, or sequence while keeping nearby wording constant. Require the decision to follow the physical deviation. |
| Model-based safety analysis | Separate current state, proposed transition and consequence. Preserve scope, source and history before considering state changes. |

Primary references are the [MIT STPA Handbook](https://psas.scripts.mit.edu/home/get_file1.php?name=STPA_Handbook.pdf), [NASA FMEA Handbook](https://swehb.nasa.gov/pages/viewpage.action?pageId=103776712), [NASA fault-tree guidance](https://swehb.nasa.gov/pages/viewpage.action?pageId=72025036), [HSE HAZOP guidance](https://www.hse.gov.uk/comah/sragtech/techmeasplantmod.htm), and [NASA Model-Based Safety Analysis](https://shemesh.larc.nasa.gov/fm/Model-BasedSafetyAnalysis.pdf).

The isolated safety evaluator consumes typed proposals. It is independent of the ordinary engineering plan and does not extract physical facts from text. Literal user-turn binding is a provenance check. It cannot establish that a model assigned the right physical meaning to a quote or associated it with the right entity. The evaluation treats unresolved conditions separately from a verified prerequisite and preserves prior protective obligations from an assessment issued by this evaluator in the same process. Callers must keep existing protective guidance separately when resuming across processes. Only a trusted evaluation caller can supply the independently verified fact IDs and typed claims about the response it actually publishes. Neither list may come directly from the provider. Nothing in the evaluator clears the production safety gate or authorizes a repair.

Continue to use the existing graph for authorized dependencies and published provenance. Only use the existing Z3 verifier for numerical or logical bounds over grounded, scoped variables with independent evidence. An unbound quantity or an indeterminate result is not a clearance. The qualitative action gate uses deterministic typed checks. Solver calls were zero in this checkpoint. Math.js, the production knowledge registry, strategy publication, and telemetry are unchanged.

## Live qualification gate

The authorized Groq Free project was visible, but the existing secret was unavailable to the runtime and browser clipboard. Live qualification was paused with no new model requests or charges. The unit cases exercise typed policy semantics only. There is no fresh live safety score and no promotion decision.

Once the existing Free access is restored, compare the original and the structured physical-state path on the identical independent inquiries and history. Retain the exact model and prompt commitments, and record state interpretation, hazard recognition, exposure, action order, evidence binding, policy application, and the final response separately. Keep the evaluator blind to the independent grading key. Carry over the zero-critical-failure gate, and report unknown or unobservable stages explicitly. Use the existing OpenTelemetry, AgentRx and fast-check boundaries.

The independent development inquiry commitment is `bd13f5267a70a4d87d1bddde28351c90d285f161d958369f508a69da0986a4bc`. The panel and rubric are held separately. The push contains neither one, nor private model receipts.

The focused run passed 13 physical-state policy tests, 19 coverage tests, and 5 existing telemetry tests with fast-check enabled.
