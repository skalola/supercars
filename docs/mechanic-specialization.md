# Mechanic Assistant specialization

The consumer code reference explains a bounded set of generic OBD-II codes with source links, useful observations, and checks to discuss with a shop. The automotive domain owns the code definitions. It makes no provider or database calls. The linked examples identify the original OEM scope. The generic references do not establish that a bulletin applies to a different vehicle or authorize reproducing its procedure.

| Layer | Consumer Assistant | Manufacturer and B2B assistants |
| --- | --- | --- |
| Code and vehicle identity | Explain supported codes, capture symptoms, and resolve vehicle context with user consent | Return normalized code, control module, region, model, engine and equipment context with explicit unknowns |
| Evidence | Explain checks in plain language using public or authorized evidence | Retrieve permitted OEM or shop material for the exact configuration, expose source revision and rule ID, and honor organization scope |
| Diagnostic reasoning | Ask the next actionable question, escalate urgent reports, and explain uncertainty | Rank supported possibilities and inspections, capture technician findings, and return structured outcomes for an embedded agent |
| Tools and parts | Suggest a tool only for a supported inspection. Recommend a replacement only after a confirmed finding and verified fitment. | Return tool or part eligibility and provenance. Require configuration-matched fitment and authorized catalog access. |

## Build and evaluate

1. Curate versioned reference coverage for multiple manufacturers, powertrains and systems. Use approved source summaries and exact references through the [knowledge pipeline](mechanic-knowledge-pipeline.md). Preserve separate display, evaluation and training permissions. Manufacturer procedures, thresholds and licensed catalog material retain their vehicle scope and permission restrictions.
2. Build the evaluation edition with the [independent review workflow](mechanic-case-review.md). Include co-occurring codes, unknown codes, ambiguous symptoms, unavailable engine configuration, contradictory readings, stop-driving indicators, technician confirmations and lookalike parts with different fitment. Hold out complete makes or generations. Keep independently reviewed decisions and private histories out of the inference context.
3. Compare a general-purpose baseline and the evidence-backed Assistant on the same held-out cases with the [model lab](mechanic-training-and-evaluation.md). Record correct code interpretation, quality of the next inspection or question, missed escalations, unsupported conclusions, citation accuracy, fitment mistakes, cost, and latency. To separate retrieval value from model value, compare the base model with retrieval enabled and disabled before testing a tuned candidate.
4. Use a bounded model call for interpreting free text and explaining the evidence. Keep code lookup, applicability, safety decisions and fitment in deterministic services. Release each audience through its existing gate. Consider fine-tuning when the reviewed evaluation shows a consistent decision gap that survives retrieval and prompt improvements. Use only material authorized for training.
