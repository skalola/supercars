# SupercarDash B2B Developer Platform — Sprint 6

Sprint 6 introduces framework-independent intelligence orchestration and a commercial evaluation surface. One vehicle identity is resolved per request and reused across service, mechanic, or parts evaluation.

## Deterministic boundaries

- Service intelligence adapts reviewed maintenance rules and customer-supplied history. Missing history is never treated as proof that work was missed.
- Parts evaluation reuses the four-state fitment evaluator from Sprint 4.
- Mechanic recommendations remain gated because the synthetic suite does not yet contain both actionable and abstention mechanic scenarios. The endpoint returns `BENCHMARK_GATE_NOT_MET`; it does not invent failure modes or diagnoses.
- Existing recommendation policy continues to require evidence, inspection rules for possible causes, and technician/provider evidence for confirmed findings.

## Commercial delivery

- `POST /api/v1/intelligence/evaluate` uses the existing credential, scope, entitlement, quota, manufacturer restriction, audit, and response-envelope boundaries.
- `SERVICE` requires `maintenance:read` and the `maintenance.evaluate` entitlement.
- `MECHANIC` requires `mechanic:read` and the `mechanic.evaluate` entitlement.
- `PARTS` requires `fitment:evaluate` and the existing `fitment.evaluate` entitlement.
- Test keys remain limited to documented fixtures and 25 requests per hour.
- Sandbox service and parts evaluations use synthetic permitted fixtures; they do not read unrestricted production parts or private owner history.
- Live maintenance rows with unknown redistribution rights are withheld until their evidence is explicitly permitted and reviewed.

The developer evaluation workbench displays the actual response, compares deterministic codes with a customer-entered baseline, and downloads a JSON summary suitable for internal review. The report labels itself as an evidence summary rather than a mechanical diagnosis.

No new schema, dependency, polling, background job, or AI request was introduced.
