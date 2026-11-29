# Mechanic Intelligence Foundation Audit

The authoritative-source, licensing, normalized knowledge-graph, importer, and validation plan is maintained in [`mechanic-intelligence-source-assessment.md`](mechanic-intelligence-source-assessment.md).

## Decision

Mechanic Intelligence is an independent backend domain that composes existing vehicle, maintenance, service, parts, and engineering capabilities. It is not a new frontend recommendation engine and does not own supplier commerce, consumer pages, or enterprise transport.

The first implementation establishes shared domain contracts and safety policy without changing the database. Persistence should follow only after benchmark fixtures prove which missing relationships must be queried and maintained.

## Concept-to-existing-model map

| Proposed concept | Existing foundation | Coverage | Decision |
| --- | --- | --- | --- |
| VehicleConfiguration | Model, ModelVariant, ModelEngineeringProfile, Vehicle, VehicleProfile, VehicleInstalledPart | Partial | Build a resolver projection over current rows; do not duplicate configurations yet |
| MechanicalSystem | PartCategory 17-system taxonomy | Strong classification, limited mechanical prose | Reuse stable system slugs; add knowledge only when sourced |
| MechanicalComponent | PartComponentType | Strong taxonomy and fitment risk, limited purpose/specification knowledge | Reuse component identity; project separate knowledge |
| ComponentRelationship | PartTypeRelationship and PartEngineeringEffect dependencies | Strong parts/build relationships | Normalize into shared domain contract; retain current storage initially |
| MaintenanceRule | MaintenanceRule and MaintenanceRulePart | Strong interval/source/confidence foundation | Reuse; extend condition-based rules only with sourced criteria |
| FailureMode | No canonical model | Missing | New knowledge is justified after licensed sources and fixture design |
| InspectionRule | Constraint findings contain prose only | Missing durable structure | Add sourced inspection knowledge after benchmark contract |
| ServiceProcedure | ServiceRecord and booking workflows record activity, not canonical procedures | Missing | Add procedure knowledge separately from performed-service facts |
| FitmentRule | ModelPartApplicability, PartApplicabilityOverride, PartCompatibility, universal rules | Strong but distributed | Adapt into one fitment result; do not create parallel compatibility logic |
| EngineeringEvidence | ModelEngineeringEvidence, ModelCatalogEvidence, performance evidence | Strong domain-specific evidence | Use a shared evidence projection before considering shared storage |
| IntelligenceResult | EngineeringRecommendation and presentation summaries | Partial | Use the mechanic assessment contract; persist only when audit/billing requires it |
| Symptom and finding | Free-text service descriptions only | Missing | Keep owner symptom and technician finding distinct in contracts and future storage |

## Existing services to reuse

- `lib/parts/engineering-contract.ts`: vehicle measurements, source types, confidence, missing-data audit.
- `lib/parts/constraint-engine.ts`: deterministic load, dependency, incompatibility, and supporting-system analysis.
- `lib/parts/part-effects.ts`: system/component effects, tradeoffs, risks, and dependencies.
- `lib/parts/part-detail-intelligence.ts`: installed-part duplication, conflict, requirement, and uncertainty decisions.
- `lib/parts/universal-applicability.ts`: conservative configuration applicability and review requirements.
- `modules/maintenance/domain/maintenance-health.ts`: current maintenance summary behavior. Its numeric presentation score is a documentation-completeness heuristic and must not become a mechanical-condition score.
- `modules/service-intelligence`: factual service-history commands and projections.
- `modules/parts-build`: installed configuration, build sheet, and recommendation presentation.
- `modules/vehicle-workspace`: public/private query plans and consumer composition.

## New domain boundary

`modules/mechanic-intelligence/domain` now defines:

- vehicle configuration references, including unresolved facts;
- mechanical systems, components, and relationships;
- failure-mode, inspection, and service-procedure knowledge;
- symptoms separated from technician findings;
- evidence with usage rights and verification state;
- structured recommendation kinds and full assessments;
- policy preventing unsupported high-confidence conclusions and unverified diagnoses.

It imports neither Next.js, React, Prisma, nor frontend components. Future consumer and enterprise delivery layers must adapt the same assessment.

## Safety invariants

- A possible cause is a hypothesis and must include a verification inspection.
- A confirmed finding requires a confirmed technician finding linked to service-provider evidence.
- High or verified confidence requires referenced, non-rejected evidence.
- Missing configuration changes an otherwise actionable recommendation into `NEEDS_INFORMATION`.
- Missing maintenance records are a history gap, not proof that service was not performed.
- Documented maintenance status is not a mechanical health diagnosis or score.
- Commercial opportunities can only reference already eligible services or parts; revenue potential cannot alter technical eligibility.
- AI-generated language cannot promote confidence or change deterministic compatibility and authorization decisions.

## Data-source and licensing gate

Before persisting failure modes, inspection steps, procedures, thresholds, labor operations, or OEM part relationships, record:

- owner of the source;
- license and commercial/API usage rights;
- permitted storage and redistribution;
- applicable market, model, variant, year, and equipment;
- review and update cadence;
- whether quoted text, derived facts, or identifiers may be exposed.

Public web pages and marketplace titles are discovery inputs, not sufficient authority for safety-critical instructions or verified fitment. Ferrari or other manufacturer materials cannot be represented as a partnership or authoritative integration without permission.

## Next implementation slice

Build the Phase 0 benchmark fixture and orchestrator interface before adding tables:

1. Define synthetic vehicle configurations, histories, symptoms, findings, maintenance rules, component relationships, and expected outcomes.
2. Adapt existing maintenance, engineering constraint, and part-fitment decisions into one assessment builder.
3. Measure false positives, abstention, evidence coverage, query counts, and latency.
4. Use benchmark failures to decide the minimum FailureMode, InspectionRule, and ServiceProcedure schema.
5. Only then create an additive migration on an isolated Neon branch.

Acceptance criteria for that slice:

- Stock, modified, ambiguous, incomplete-history, incompatible, and confirmed-finding fixtures are covered.
- The orchestrator runs without Next.js or a database when supplied fixture repositories.
- Every recommendation resolves its evidence references.
- No fixture produces a mechanical health score or unsupported diagnosis.
- Commercial opportunities are derived after technical recommendations, never before them.
