# Mechanic Assistant specialization

The consumer code reference explains a bounded set of generic OBD-II codes with source links, useful observations, and checks to discuss with a shop. The automotive domain owns the code definitions. It makes no provider or database calls. The linked examples identify the original OEM scope. The generic references do not establish that a bulletin applies to a different vehicle or authorize reproducing its procedure.

## Build at zero provider cost

The general layer ranks inspections using codes reported together and observations such as rough idle. Priority describes which check to do first. It does not estimate failure probability. The vehicle layer adds a bulletin link only when the year, make, model, code and any required symptom pattern match. The initial links cover selected Honda Civic, Toyota Prius, Chevrolet Colorado and GMC Canyon years. Check the original engine, market, calibration and VIN restrictions with the manufacturer before using the bulletin. The assistant never sends a VIN or diagnostic conversation to a provider for this workflow.

Expand the general layer with original explanations based on open engineering references. Add linked OEM examples separately and retain the original scope. Cache the small approved reference set with the application. Use DIY case write-ups and observed results to improve question wording, practical checks and missing-information handling. Label them as owner-reported and group related cases together when doing offline evaluation. An owner’s practical feedback can guide development now. Independent verification remains the basis for a validated accuracy claim and the existing commercial release gate.

Evaluate a local model as an optional explanation layer after the rule baseline. Use the same checked evidence and fixed tests, then compare reasoning quality and latency. Train on authorized cases only if that comparison reveals a repeatable gap in decision behavior. See the [source assessment](mechanic-intelligence-source-assessment.md).

| Layer | Consumer Assistant | Manufacturer and B2B assistants |
| --- | --- | --- |
| Code and vehicle identity | Explain supported codes, capture symptoms, and resolve vehicle context with user consent | Return normalized code, control module, region, model, engine and equipment context with explicit unknowns |
| Evidence | Explain checks in plain language using public or authorized evidence | Retrieve permitted OEM or shop material for the exact configuration, expose source revision and rule ID, and honor organization scope |
| Diagnostic reasoning | Ask the next actionable question, escalate urgent reports, and explain uncertainty | Rank supported possibilities and inspections, capture technician findings, and return structured outcomes for an embedded agent |
| Tools and parts | Suggest a tool only for a supported inspection. Recommend a replacement only after a confirmed finding and verified fitment. | Return tool or part eligibility and provenance. Require configuration-matched fitment and authorized catalog access. |

## Build and evaluate

The [diagnostic sprint roadmap](mechanic-diagnostic-sprints.md) sequences the work and records the exit checks.

1. Curate versioned reference coverage for multiple manufacturers, powertrains and systems. Use approved source summaries and exact references through the [knowledge pipeline](mechanic-knowledge-pipeline.md). Preserve separate display, evaluation and training permissions. Manufacturer procedures, thresholds and licensed catalog material retain their vehicle scope and permission restrictions.
2. Build the evaluation edition with the [independent review workflow](mechanic-case-review.md). Include co-occurring codes, unknown codes, ambiguous symptoms, unavailable engine configuration, contradictory readings, stop-driving indicators, technician confirmations and lookalike parts with different fitment. Hold out complete makes or generations. Keep independently reviewed decisions and private histories out of the inference context.
3. Compare a general-purpose baseline and the evidence-backed Assistant on the same held-out cases with the [model lab](mechanic-training-and-evaluation.md). Record correct code interpretation, quality of the next inspection or question, missed escalations, unsupported conclusions, citation accuracy, fitment mistakes, cost, and latency. To separate retrieval value from model value, compare the base model with retrieval enabled and disabled before testing a tuned candidate.
4. Use a bounded model call for interpreting free text and explaining the evidence. Keep code lookup, applicability, safety decisions and fitment in deterministic services. Release each audience through its existing gate. Consider fine-tuning when the reviewed evaluation shows a consistent decision gap that survives retrieval and prompt improvements. Use only material authorized for training.

## Broad fault-code lookup

The Assistant looks up the standard five-character identifier in two pinned local indexes. The generic index contains 9,359 OBD-II headings from [OBDex, CC0](https://github.com/foerbsnavi/OBDex/blob/9ba1ffa095f3140d9e21b985b322ddea3134bb60/LICENSE-DATA). The separate make index contains 6,316 distinct make/code pairs across 31 makes from the [MIT-licensed community compilation](https://github.com/Wal33D/dtc-database/tree/04c43d72e7db7197658b6f72fe582c5076d9eee8). The checked-in license for the latter is distributed with the index. The build script pins both revisions and drops conflicting rows within one scope, invalid identifiers, placeholders, and non-title data. Run `python scripts/build-mechanic-code-catalog.py` in a Python environment with PyYAML 6.0.3 to regenerate it.

Curated troubleshooting remains the first choice. Other code matches are community descriptions, and make matches require the exact make. The next check uses the reporting module and symptom to narrow the diagnosis. UDS suffixes stay visible and need module-specific interpretation. Heavy-duty SPN/FMI enters its own triage path. Manufacturer codes without a match still get scanner-information intake. Definitions alone never trigger a replacement suggestion.

The read-only catalog endpoint receives up to eight code identifiers and an optional make slug, caches public definitions, and performs no database, model or upstream calls. The diagnostic conversation stays in the browser. The commercial mechanic evaluation continues to use the existing authorized evidence and release gates.

## Vehicle-system knowledge foundation

The consumer Assistant has a shared reference for 21 systems. Each entry has a plain-language principle, reported symptoms, an observation that helps narrow the fault, a first check, a follow-up question, and a source.

| Area | Systems in the foundation |
| --- | --- |
| Engine and emissions | Combustion and ignition, air and boost, fuel delivery, cooling, lubrication, exhaust and EVAP, diesel |
| Drivetrain and chassis | Transmission and clutch, axles and differentials, brakes and ABS, steering and suspension, wheels and tires |
| Electrical and safety | 12-volt starting and charging, electrical circuits and networks, lighting and visibility, restraints, driver assistance, hybrid and EV propulsion and charging |
| Cabin and service | HVAC, body and water ingress, maintenance and service history |

We used the [ASE task guide](https://ase.com/tests/a1-a9/) to check major service-system coverage and linked public technical references for individual topics. A system entry means basic explanation and symptom guidance are available. Exact thresholds, repair steps, model-specific configuration and tools, and confirmed parts fitment require the applicable vehicle evidence. The existing reviewed knowledge adapter and commercial release gate govern those uses. The [offline foundation report](../scripts/mechanic-foundation-report.ts) lists the consumer entries separately from manufacturer validation.

## Language handling and remaining gaps

The Assistant recognizes common driver phrases, workshop abbreviations, and one-edit typos in a bounded automotive vocabulary. Text stays as typed in the conversation. The interpretation layer retains negation and asks for confirmation when characters in a scan code are ambiguous. Examples include brake grinding, grinding into a specific gear, overnight battery drain, and EV charge-port wording. Recheck those examples alongside negative safety cases when changing the vocabulary.

| Gap | What still needs coverage |
| --- | --- |
| Vehicle-specific service information | More approved OEM bulletins and manuals by model, year, engine, production range and region. Exact test sequences, electrical pinouts, specifications, calibration triggers, and service limits remain vehicle-specific. |
| Proprietary and legacy codes | Control-module-specific variants, UDS suffix semantics, pre-OBD-II, wider heavy-duty J1939, and manufacturer data for models absent from the public indexes. |
| Diagnosis from test results | Deeper decision trees for each system, including passive checks, measurements, conflicting observations, follow-up decisions, and verification after a repair. The current foundation supplies useful first checks. |
| Repair and parts recommendations | Verified fitment, applicable tool and procedure requirements, part supersessions, and evidence that distinguishes a suspected part from a confirmed fault. |
| Language and validation | Regional jargon, other languages, misspellings beyond the bounded vocabulary, and multi-symptom conversations. Independently confirmed repair outcomes are still needed for an accuracy benchmark. |
