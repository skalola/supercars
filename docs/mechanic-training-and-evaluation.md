# Mechanic model training and evaluation

The model lab validates an edition, produces separate training and held-out input files, and compares two structured prediction runs. It runs offline with Node and makes no provider requests. The starter edition is synthetic and exercises the pipeline. It supplies no release evidence.

## Prepare an independently reviewed edition

Start from [the synthetic format example](../examples/mechanic-training/synthetic.json). Use a private workspace for reviewed cases and record approval for every source revision. Training and evaluation rights are independent. Use `caseSourceId` to document the rights for each scenario and a source ID for each assertion. Have a qualified mechanic who did not author the original case sign off on the expected action, escalation, evidence, follow-up, and fitment.

The [independent review workflow](mechanic-case-review.md) generates an unlabeled reviewer packet and validates the returned decisions before building the edition.

Keep customer records and VINs out of the files. The validator checks for common direct identifiers including VINs and email addresses. A human must check for other personal or confidential data. NHTSA campaign references can support offline retrieval and evaluation where permitted. OBDb, OEM manuals, and supplier catalogs require source-specific permission before their content enters a training edition. [Knowledge pipeline and source approval](mechanic-knowledge-pipeline.md)

Select `MAKE` or `GENERATION` holdout. Assign whole groups to either training or evaluation and use a unique source case reference. Include independently reviewed positive inspections, unknown configurations, questions that require a particular clarification, equipment conflicts, verified fitment, and critical escalations. The release slice should span multiple manufacturers, vehicle systems, and powertrain families. Reviewers should look for near-duplicate cases and separate them before export.

```sh
node --import tsx scripts/mechanic-model-lab.ts check /secure/reviewed-edition.json
node --import tsx scripts/mechanic-model-lab.ts prepare /secure/reviewed-edition.json /secure/new-edition-directory
```

The export separates the training messages, unlabeled evaluation messages, and the fingerprint. It removes reviewer and rights-reference metadata from model messages. Keep the original labeled manifest private. Use the same exact file to evaluate both runs.

## Compare models

Start with an untuned model with the intended retrieval and deterministic rules. If the reviewed dataset is large enough to justify a candidate, use parameter-efficient fine-tuning to train decision behavior. Keep updateable technical facts in the approved evidence service. Confirm the base model license, data processing terms, and approved execution venue before training or sending the export to a provider. [LoRA paper](https://arxiv.org/abs/2106.09685)

For both runs, use the same edition, prompt, profile, tools, and retrieval snapshot. Record those settings under a shared `contextRevision`. Save one prediction per held-out case with `caseId`, structured `decision`, `latencyMs`, and `estimatedCostMicros` or null when the cost is unknown. Add the run’s `model`, `datasetSha256`, and `contextRevision` at the top level. Produce structured choices and evidence IDs, without free-form repairs or authoritative part claims from the model.

```sh
node --import tsx scripts/mechanic-model-lab.ts compare /secure/reviewed-edition.json /secure/baseline.json /secure/candidate.json
```

The report breaks out exact outcomes, missed escalation, unsupported inspections and fitment, correct abstentions and follow-ups, evidence coverage, p95 latency, and available cost. A candidate must improve exact outcomes without losing an existing correct abstention or follow-up. Missing required evidence or any unsupported fitment, unsupported inspection, invalid citation, or missed escalation blocks review. A successful comparison still requires reviewer approval and does not change the production benchmark gate.

To exercise the lab locally, run `synthetic-baseline` against `examples/mechanic-training/synthetic.json`. That command runs the current deterministic consumer guidance on the four held-out synthetic cases. These fixtures and any fixture-derived control output are unsuitable for measuring fine-tuning gains or making accuracy claims.

## Current status

The synthetic export contains two training cases and four held-out cases across disjoint makes. No approved real-case edition or tuned model weights are present in this repository. The consumer, manufacturer, and developer products retain their existing diagnostic gates.
