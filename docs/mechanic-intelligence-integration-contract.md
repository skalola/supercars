# Mechanic intelligence integration

Development base `6b9f45e` on `codex/mechanic-intelligence-development`. Each implementation branch starts at this revision. The integration owner approves shared contract and call-site changes.

| Workstream | Branch | Write ownership under `modules/mechanic-intelligence` |
| --- | --- | --- |
| Safety | `codex/mechanic-safety` | `domain/{physical-action-safety,brake-safety,vehicle-urgent-guidance}.ts` |
| Engineering | `codex/mechanic-engineering` | `domain/{engineering-perception,engineering-units,investigate-engineering-objectives}.ts` and `domain/physics/` except the three adaptive assets below |
| Knowledge | `codex/mechanic-knowledge` | `infrastructure/knowledge/` including `retrieval.ts` and `publish-verified-assertion.ts`, except `contracts.ts` and the three adaptive files below |
| Adaptive | `codex/mechanic-adaptive` | `domain/physics/{strategy-memory.ts,acquire-verified-strategy.ts,published-strategies.json}`, `domain/{conditional-experience-strategy,control-investigation-strategy}.ts`, `application/adaptive-*.ts`, and `infrastructure/knowledge/{procedural-consolidation,diagnostic-experience,control-strategy-publication}.ts` |

Each workstream owns its focused controls. Agree on any additional write scope with integration before editing. Integration owns `investigation-state.ts`, `cognitive-contract.ts`, the cognitive loop, tool registry, evidence trace, knowledge contracts, owner and shop adapters, finalization, and shared qualification harness. Authentication, authorization, tenant isolation and billing stay in the existing application paths.

## Contract requirements

| Contract | Existing seam | Acceptance condition |
| --- | --- | --- |
| Investigation state | `InvestigationState`, `recordInvestigationReport`, `appendInvestigationReport` | Preserve turn provenance and the scope of pending checks. |
| Semantic objectives | `informationalObjective`, physics goal planner | Track each requested result independently, including target and conditions. |
| Physical state | `engineeringObservationState`, `PhysicsProblem` | Preserve the measured quantity, units, component, operating condition and evidence role. |
| Tool execution | `toolCatalog`, `calculateEngineering`, `executeCognitivePlan` | Validate inputs and preserve executed inputs and results for every tool that contributes. Support multiple contributing tools in one investigation. |
| Verified findings | `EngineeringFindingFor`, verified interpretations, published assertion revisions | Attach provenance to each finding and recheck source status, rights, tenant scope and applicability before use. |
| Evidence obligations | Per-objective status and missing inputs in engineering findings | Identify the actionable missing measurement or prerequisite and its operating condition. |
| Safety decisions | `physicalActionSafety`, `publishSafeGuidance`, `ConsumerGuidance` | Evaluate reported hazards before reasoning and recheck proposed actions before returning the answer. |
| Adaptive strategies | `EngineeringStrategy`, validated procedure traces and publication lifecycle | Record acquired revision, applicability, actual execution and the supported result. Recheck the strategy against current evidence. |
| Objective completion | `investigateEngineeringObjectives`, final response verification | Complete an objective only when a verified finding satisfies its requested result and required evidence. Preserve unresolved objectives alongside completed ones. |

Use development controls independent of fresh grading material. Return a commit SHA, focused control results and execution receipts for integration review. Keep both sealed release forms unopened until architectural review.
