import assert from "node:assert/strict";
import test from "node:test";
import { verifyProcedureSequence, type VerifiedProcedureDefinition, type ProcedureExecutionEvidence } from "../modules/mechanic-intelligence/domain/verified-procedure-sequence";
import type { FastenerSpecification } from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const grant = {use: "NONCOMMERCIAL_EVALUATION"} as const;
const scope = {vehicleId: "fixture-vehicle", configurationRevision: 3, installationId: "fixture-install", installedPartId: "fixture-cover"};
const identity = {componentId: "fixture-cap", componentPosition: "left", fastenerId: "fixture-bolt", installedPartId: scope.installedPartId,
  configuration: "FACTORY", fastenerCondition: "NEW"} as const;
const pointer = (label: string, hash: string) => ({locator: label, sha256: hash.repeat(64)});
const source = {id: "procedure-source", revision: "r1", state: "PUBLISHED", grants: [grant]} as const;
const specSource = {...source, id: "specification-source", revision: "r2"};
const tightening = {lubrication: "DRY", singleUse: true, sequence: ["b1"],
  stages: [{kind: "TORQUE", value: 41, unit: "N·m"}, {kind: "ANGLE", value: 47, unit: "deg"}]} as const;
const assertion: FastenerSpecification = {
  id: "verified-spec", state: "PUBLISHED", independentlyVerified: true, grants: [grant],
  applicability: {...identity, makeId: "mock", modelId: "mock", years: {first: 2020, last: 2020}},
  source: {id: specSource.id, revision: specSource.revision, locator: "spec page", evidenceSha256: "f".repeat(64)},
  tightening,
};
const definition: VerifiedProcedureDefinition = {
  id: "test-process", revision: "v5", state: "PUBLISHED", separatelyReviewed: true, grants: [grant], applicability: scope,
  source: {...source, evidence: pointer("procedure", "a")},
  steps: [
    {id: "safety", phase: "SAFETY", dependsOn: [], evidence: pointer("safe instructions", "b")},
    {id: "tighten", phase: "OPERATION", dependsOn: ["safety"], evidence: pointer("tightening instructions", "c"),
      tightening: {...identity, assertionId: assertion.id, sourceId: specSource.id, sourceRevision: specSource.revision}},
    {id: "inspect", phase: "COMPLETION", dependsOn: ["tighten"], evidence: pointer("inspection instructions", "d")},
  ],
};
const execution = {...scope, executionId: "fixture-run", procedureId: definition.id, procedureRevision: definition.revision};
const record = {...identity, vehicleRevision: 3, lubrication: "DRY",
  stages: tightening.stages.map((stage, i) => ({...stage, stage: i + 1, position: "b1"}))};
const installations = [{...scope, stepId: "tighten", question: {
  vehicle: {revision: 3, makeId: "mock", modelId: "mock", year: 2020},
  installed: {...identity, verified: true, vehicleRevision: 3},
}}];
const receipts: ProcedureExecutionEvidence[] = definition.steps.map((step, i) => ({
  ...execution, stepId: step.id, result: "SATISFIED" as const, independentlyReviewed: true,
  evidence: pointer("observed " + step.id, "e"), observedAt: i + 1, validUntil: 4,
  ...(step.id === "tighten" ? {tighteningRecord: record} : {}),
}));
const input = {execution, currentConfiguration: {...scope, independentlyReviewed: true}, definition, evidence: receipts,
  sources: [source, specSource], context: grant, now: 4, fasteners: {assertions: [assertion], installations}};
const withheld = {status: "WITHHELD", reason: "TIGHTENING_UNCONFIRMED", stepId: "tighten"};
const changeReceipt = (patch: Partial<(typeof receipts)[number]>) =>
  receipts.map(receipt => receipt.stepId === "tighten" ? {...receipt, ...patch} : receipt);

test("completion returns a verified tightening receipt with the pinned source evidence", () => {
  const result = verifyProcedureSequence(input);
  assert.equal(result.status, "VERIFIED_COMPLETE");
  assert.deepEqual(result.tighteningProofs?.map(({stepId, proof}) => [stepId, proof.evidence, proof.stages]),
    [["tighten", [{...assertion.source, assertionId: assertion.id}], record.stages]]);
});

test("reviewed generic satisfaction cannot replace complete ordered tightening evidence", () => {
  for (const tighteningRecord of [undefined, {...record, stages: record.stages.slice(0, 1)},
    {...record, stages: record.stages.slice().reverse()}, {...record, fastenerCondition: "REUSED"},
    {...record, vehicleRevision: 2}]) {
    assert.deepEqual(verifyProcedureSequence({...input, evidence: changeReceipt({tighteningRecord})}), withheld);
  }
});

test("tightening requires the independently reviewed installation, live exact source and noncircular evidence", () => {
  for (const fasteners of [undefined, {...input.fasteners, installations: [...installations, ...installations]},
    {...input.fasteners, installations: [{...installations[0], installationId: "another-install"}]},
    {...input.fasteners, installations: [{...installations[0], question: {...installations[0].question,
      installed: {...installations[0].question.installed, fastenerId: "another-bolt"}}}]},
    {...input.fasteners, assertions: [{...assertion, id: "replacement-assertion"}]},
    {...input.fasteners, assertions: [assertion, {...assertion, id: "conflicting-assertion",
      tightening: {...tightening, stages: tightening.stages.slice(0, 1)}}]},
  ]) assert.deepEqual(verifyProcedureSequence({...input, fasteners}), withheld);
  assert.deepEqual(verifyProcedureSequence({...input, sources: [source, {...specSource, state: "WITHDRAWN"}]}), withheld);
  assert.deepEqual(verifyProcedureSequence({...input, evidence: changeReceipt({evidence: pointer("renamed source page", "f")})}), withheld);
});

import { verifyConfiguredTightening } from "../modules/mechanic-intelligence/application/verify-configured-tightening";
import { importConfiguration, reviseConfiguration } from "../scripts/vehicle-configuration/configuration.mjs";

test("rechecks the current installed assembly before accepting a recorded procedure", () => {
  const vehicle = { id: scope.vehicleId, modelId: "mock", year: 2020 };
  const initial = importConfiguration({ vehicle, profile: undefined });
  const installation = {
    slot: identity.componentPosition, componentTypeId: identity.componentId, part: { catalogId: scope.installedPartId },
    effectiveAt: "2025-02-01",
  };
  const prior = reviseConfiguration(initial, { expectedRevision: 1, change: {
    ...installation, kind: "RECORD_INSTALLATION", id: "prior", evidenceId: "prior-review",
  } });
  const journal = reviseConfiguration(prior, { expectedRevision: 2, change: {
    ...installation, kind: "REPLACE", targetId: "prior", id: scope.installationId, evidenceId: "replacement",
    effectiveAt: "2025-03-01",
  } });
  const configuration = {
    journal, identity: { ...vehicle, vehicleId: vehicle.id, makeId: "mock", reviewed: true, evidenceId: "identity" },
    reviews: [{ ...identity, vehicleId: vehicle.id, vehicleRevision: 3, slot: installation.slot,
      installationId: scope.installationId, installationEvidenceId: "replacement", evidenceId: "inspection", reviewed: true }],
  };
  assert.equal(verifyConfiguredTightening(input, configuration, [assertion]).status, "VERIFIED_COMPLETE");
  const disputed = reviseConfiguration(journal, { expectedRevision: 3, change: {
    kind: "DISPUTE", targetId: scope.installationId, evidenceId: "conflicting-inspection",
  } });
  for (const snapshot of [prior, disputed]) {
    assert.deepEqual(verifyConfiguredTightening(input, { ...configuration, journal: snapshot }, [assertion]),
      { status: "WITHHELD", reason: "CONFIGURATION_MISMATCH", stepId: "tighten" });
  }
  assert.deepEqual(verifyConfiguredTightening(input, configuration, []), withheld);
});
