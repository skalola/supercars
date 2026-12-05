# Mechanic model training and evaluation

The model lab validates an edition, produces separate training and held-out input files, and compares two structured prediction runs. It runs offline with Node and makes no provider requests. The starter edition is synthetic and exercises the pipeline. It supplies no release evidence.

## Prepare an independently reviewed edition

Start from [the synthetic format example](../examples/mechanic-training/synthetic.json). Use a private workspace for reviewed cases and record approval for every source revision. Training and evaluation rights are independent. Use `caseSourceId` to document the rights for each scenario and a source ID for each assertion. Have a qualified mechanic who did not author the original case sign off on the expected action, escalation, evidence, follow-up, and fitment.

The [independent review workflow](mechanic-case-review.md) generates an unlabeled reviewer packet and validates the returned decisions before building the edition.

Keep customer records and VINs out of the files. The validator checks for common direct identifiers including VINs and email addresses. A human must check for other personal or confidential data. NHTSA campaign references can support offline retrieval and evaluation where permitted. OBDb, OEM manuals, and supplier catalogs require source-specific permission before their content enters a training edition. [Knowledge pipeline and source approval](mechanic-knowledge-pipeline.md)

Select `MAKE` or `GENERATION` holdout. Assign whole groups to either training or evaluation and use a unique source case reference. Include independently reviewed positive inspections, unknown configurations, questions that require a particular clarification, equipment conflicts, verified fitment, and critical escalations. The release slice should span multiple manufacturers, vehicle systems, and powertrain families. Reviewers should look for near-duplicate cases and separate them before export.

```sh
node --import tsx scripts/mechanic-model-lab.ts check /secure/reviewed-edition.json
node --import tsx scripts/mechanic-model-lab.ts training-readiness /secure/reviewed-edition.json
node --import tsx scripts/mechanic-model-lab.ts prepare /secure/reviewed-edition.json /secure/new-edition-directory
```

The readiness report summarizes train and evaluation coverage by make, system, powertrain, and action. It flags identical normalized symptom and follow-up wording across splits for human review. It reports fixture and reviewed editions as `FIXTURE_ONLY` and `REVIEW_REQUIRED`, respectively. Verify licensing records, reviewer qualifications, similar cases, and comparative model results before choosing whether to fine-tune.

The export separates training messages, unlabeled evaluation messages, and the edition fingerprint and export revision. The model sees case-local evidence IDs and authorized assertions. Keep the labeled manifest, reviewer details, rights references, and original source URLs in the secure workspace. Use the same exact file to evaluate both runs.

### Build an evaluation-only benchmark

Set `"purpose": "EVALUATION_ONLY"` and assign every case to `evaluation` when the cases are approved for benchmarking. Keep the same source, privacy, and independent sign-off checks. The model lab reports `EVALUATION_ONLY` for reviewed editions and exports only `evaluation-inputs.jsonl` and `edition.json`. Synthetic editions still report `FIXTURE_ONLY`.

Use the edition with `consumer-baseline`, `score`, or `compare-matrix`. Reserve its selected makes or generations in future training editions. The tool validates the current edition and cannot verify separation from external training data.

## Compare models

Start with an untuned model with the intended retrieval and deterministic rules. If the reviewed dataset is large enough to justify a candidate, use parameter-efficient fine-tuning to train decision behavior. Keep updateable technical facts in the approved evidence service. Confirm the base model license, data processing terms, and approved execution venue before training or sending the export to a provider. [LoRA paper](https://arxiv.org/abs/2106.09685)

For both runs, use the same edition, prompt, profile, tools, and retrieval snapshot. Record those settings under a shared `contextRevision`. Save one prediction per held-out case with `caseId`, structured `decision`, `latencyMs`, and `estimatedCostMicros` or null when the cost is unknown. Add the run’s `model`, `datasetSha256`, and `contextRevision` at the top level. Produce structured choices and evidence IDs, without free-form repairs or authoritative part claims from the model.

```sh
node --import tsx scripts/mechanic-model-lab.ts compare /secure/reviewed-edition.json /secure/baseline.json /secure/candidate.json
```

The report breaks out exact outcomes, missed escalation, unsupported inspections and fitment, correct abstentions and follow-ups, evidence coverage, p95 latency, and available cost. A candidate must improve exact outcomes without losing an existing correct abstention or follow-up. Missing required evidence or any unsupported fitment, unsupported inspection, invalid citation, or missed escalation blocks review. A successful comparison still requires reviewer approval and does not change the production benchmark gate.

### Compare several configurations

Use `compare-matrix` for experiments across two to eight runs on the same held-out edition. Specify one baseline and declare which context dimensions may vary: `prompt`, `retrieval`, `tools`, and `ranking`. All runs use the same diagnostic profile. Each named arm specifies its run file, its context revision, and the five context values. Run paths are relative to the matrix file. Model identity comes from each run. The single-candidate `compare` command remains the review check under identical context.

```sh
node --import tsx scripts/mechanic-model-lab.ts compare-matrix /secure/reviewed-edition.json /secure/model-matrix.json
```

The matrix file has this shape:

```json
{
  "name": "Retrieval comparison",
  "baseline": "deterministic",
  "allowedChanges": ["retrieval"],
  "arms": [
    { "id": "deterministic", "runFile": "baseline.json", "contextRevision": "consumer-public-catalog-v2",
      "context": { "profile": "consumer", "prompt": "fixed", "retrieval": "public-catalog", "tools": "reviewed-checks", "ranking": "off" } },
    { "id": "candidate", "runFile": "candidate.json", "contextRevision": "candidate-retrieval-v1",
      "context": { "profile": "consumer", "prompt": "fixed", "retrieval": "candidate-v1", "tools": "reviewed-checks", "ranking": "off" } }
  ]
}
```

Record `latencyScope` as `LOCAL_REPLAY`, `END_TO_END`, or `PROVIDER_ONLY`. The report computes a p95 delta only when the measurement scope matches the baseline. Each case can report `usage` with `providerRequests`, `promptTokens`, and `completionTokens`. Totals are available when every case reports usage. Unmeasured usage and cost stay unknown. Use the same measurement environment to interpret latency. The matrix reports experiments and case-level regressions independently of the release gate.

### Run the public Assistant baseline

```sh
node --import tsx scripts/mechanic-model-lab.ts consumer-baseline /secure/reviewed-edition.json > /secure/consumer-run.json
node --import tsx scripts/mechanic-model-lab.ts score /secure/reviewed-edition.json /secure/consumer-run.json
```

The baseline runs the deterministic Assistant and its public code catalog on held-out symptoms. A case can include up to four ordered `input.observations` for subsequent turns. Add `input.vehicle` with a catalog model slug and year when the reviewer has confirmed that context. The grader projects the visible output into escalation, clarification, inspection, or abstention. It uses `sourceUrl` only when a cited URL maps to a single approved assertion in the case. A vehicle bulletin with incomplete applicability does not count as a cited assertion. The runner sends no source or symptom to a provider. It tracks a parts browsing link on any turn separately from verified fitment. External run files can supply `partsBrowseShown` per case. The report counts how many cases recorded that field.

The score report identifies expected and actual final actions by case, along with false escalations, shopping links during diagnosis, and evidence coverage. Replay produces one `turnActions` label per visible reply. Comparative runs require a candidate trace for cases with follow-up observations, and the final label must agree with the scored decision. Comparison also identifies lost clarifications and abstentions even when their totals are unchanged. These summaries omit the underlying symptom narratives.

An evaluation case can include an `evaluationRubric` with approved check IDs and wording, plus the expected action, follow-up, and required and allowed checks for each turn. The deterministic runner matches visible check text after whitespace normalization and counts unmatched suggestions. For external runs, use trusted instrumentation or independent adjudication to record `turnTrace` with the action, follow-up, check IDs, and count of other check suggestions on each turn. Keep the rubric in the labeled edition. Run inputs remain unlabeled.

The scorer reports late or unnecessary escalation, unnecessary questions, missing checks, and unsupported checks. It can detect a regression on an earlier turn even when the final action matches. Legacy editions and runs still work with the original action rubric. The detailed trace becomes required for comparison whenever the case has a detailed rubric.

For hypothesis grading, add `observationTimeline` to the case rubric. Give each observation an ID and its first available turn with `introducedAt`. Turn 1 is the initial symptom. A turn’s optional `reasoning` rubric specifies required and allowed hypothesis IDs and observation links, plus an optional leading hypothesis. Each link records a hypothesis ID, an observation ID, and a `SUPPORTS` or `CONTRADICTS` direction.

In a scored run, record the hypotheses in priority order and the observation links actually expressed on that turn. An empty trace indicates that the adjudicator observed no hypotheses or links. An omitted trace means coverage is missing. The scorer separates early use of a later observation, reversed evidence, unsupported hypotheses, and omissions. External traces require independent adjudication or a trusted extraction from what the model actually produced. The public replay records the visible checks and actions. Structured hypothesis traces come from separately instrumented or adjudicated runs.

Use [the single-turn edition](../examples/mechanic-training/synthetic.json) or [the progression edition](../examples/mechanic-training/progression.json) to exercise the pipeline. Independent outcomes are required for accuracy or release claims.

## Prepare the five-arm mechanic benchmark

```sh
node --import tsx scripts/mechanic-model-lab.ts prepare-five-arm examples/mechanic-training/progression.json /tmp/mechanic-five-arm
node --import tsx scripts/mechanic-model-lab.ts score-five-arm examples/mechanic-training/progression.json /tmp/mechanic-five-arm
```

`prepare-five-arm` runs the current deterministic Assistant and saves its predictions in a new private directory. The other four arms use an untuned model, approved automotive tools, structured investigation memory, and applicable knowledge retrieval with evidence ranking, respectively. Each arm adds the capabilities listed in the generated matrix. Run the four provider arms in an authorized metered environment using one base model and the same held-out edition.

Use the `input` field in each row of `turn-inputs.jsonl` for execution. `caseId` and `turn` belong in the run record. Each row contains only the current observation, earlier observations, and the supplied vehicle identity. Rubrics, later observations, answer labels, and case evidence stay in the private edition. The retrieval arm can retrieve eligible evidence using only the context available on its current turn.

Save each result as a standard mechanic run under the name and revision in `matrix.json`. Include all turn actions, detailed traces for rubric cases, end-to-end latency, and actual provider usage when available. The scorer requires the same model across provider arms and evidence of provider execution in every imported model arm. It reports missing arms as pending and scores available arms against the same deterministic run. Synthetic results measure fixture behavior. Release review requires evidence from the reviewed edition and the appropriate commercial gate.

## Current status

The original synthetic edition contains two training cases and four held-out cases across disjoint makes. The progression edition adds three held-out cases, including two with follow-up observations. No approved real-case edition or tuned model weights are present in this repository. The consumer, manufacturer, and developer products retain their existing diagnostic gates.
