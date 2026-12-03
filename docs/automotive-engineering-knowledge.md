# Automotive engineering knowledge infrastructure

The competency catalog defines where knowledge belongs and which topics still need evidence. Diagnostic families, reviewed rules, and evaluation cases serve their existing roles. The catalog is the shared taxonomy for engineering knowledge acquisition across consumer, manufacturer, and parts workflows.

## Competency catalog

Version 1.0.0 records 41 independently authored concepts across all 35 top-level specification categories in A1–A8. A9, L1–L4, G1, and P2 are registered for later development. L2's ASE scope covers medium- and heavy-duty diesel. A9 is the light-vehicle diesel track. P2 is reserved for B2B parts specialization. [ASE test series](https://ase.com/tests/ase-certification-test-series/) · [2026 automobile test specifications](https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf)

Each concept has a stable identifier, domain, specification locator, and any related SupercarDash vehicle-system IDs. Thirty-eight concepts point to at least one existing system guide. Three have no linked guide: rotating-assembly geometry, automatic-transmission removal and installation, and internal automatic-transmission reaction elements. A guide link is a navigation aid. Evidence, applicability, and independent review determine usable technical depth. Keep concept IDs stable as labels and source mappings change.

```sh
node --import tsx scripts/mechanic-model-lab.ts competency-coverage
```

The report runs locally and distinguishes the authored foundation catalog from planned domains. The ASE references are for scope and category alignment. The catalog stores original labels and source locators. Question banks, task wording, and study content require their own permission review before any ingestion or model use.

## First engineering evidence batch

The repository holds eight original assertions derived from idealized models in Modelica Standard Library v4.1.0. They link to 15 of the 41 concepts across A1–A7. Each records input and output quantities, units, model assumptions, linked competencies, and the exact source locator. The source record includes the publisher, release and BSD-3-Clause license. The repository stores original summaries and the source links. [Modelica source release](https://github.com/modelica/ModelicaStandardLibrary/tree/v4.1.0) · [Source license and attribution](https://github.com/modelica/ModelicaStandardLibrary/blob/v4.1.0/LICENSE)

```sh
node --import tsx scripts/mechanic-model-lab.ts engineering-evidence loaded-circuit-behavior
```

The offline lookup returns up to twelve assertions per competency and identifies empty coverage for known concepts. The records are scoped to general engineering models and pending independent review. They describe relationships under their stated assumptions. Vehicle-specific values, manufacturer service instructions, and observed repair outcomes require their own source tracks. The existing vehicle-specific rule path remains the source for authorized rules.

## Build order

1. **Acquire evidence by concept.** Prioritize gaps in A1–A8. For each candidate source, record its publisher, revision, permitted uses, and technical authority using the existing evidence registry and review workflow. Start with narrowly scoped engineering principles and reviewed diagrams or relations where permissions allow. For configuration-specific specifications, procedures, or tolerances, require applicability and an authorized source.
2. **Normalize reusable assertions.** Map individual assertions to stable competency IDs and existing systems, components, measurements, or diagnostic relationships. Capture conditions, units, provenance, review state, and contrary evidence. Use the existing reviewed bundle for vehicle-specific rules and add a concept linkage when the first authorized batch is ready. Keep source documents at their original location where possible.
3. **Retrieve bounded evidence.** Use concept, system, and confirmed vehicle context to retrieve only eligible assertions. Preserve the existing scope and rights checks for consumer, manufacturer, and API channels. Measure lexical retrieval and coverage gaps before introducing new search infrastructure.
4. **Reason from evidence.** Give the existing orchestrator a small, applicable evidence set, with safety checks and deterministic specifications kept in their existing services. Track which assertions support, weaken, or leave a hypothesis unresolved. Validate transfer to unfamiliar symptoms through independently reviewed cases.
5. **Expand depth and specialization.** Measure coverage by evidence type and configuration, then expand into A9, L1–L4, G1 and P2. Keep technical content revisionable in retrieval and assess fine-tuning only after comparative evaluation.

ASE Master Automobile Technician-level theoretical breadth is a target for knowledge coverage. Independent testing is required to establish the agent's actual competence. [Source assessment](mechanic-intelligence-source-assessment.md) · [Existing reviewed knowledge workflow](mechanic-knowledge-pipeline.md)
