import assert from "node:assert/strict";
import test from "node:test";
import { verifyProcedureSequence, type ProcedureExecutionEvidence, type VerifiedProcedureDefinition }
  from "../modules/mechanic-intelligence/domain/verified-procedure-sequence";
import type { FastenerSourceRevision } from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const grant = { use: "TENANT_AUTHORIZED", tenantId: "fixture-tenant" } as const;
const source: FastenerSourceRevision = { id: "fixture-document", revision: "edition-4", state: "PUBLISHED", grants: [grant] };
const configuration = { vehicleId: "fixture-vehicle", configurationRevision: 3, installationId: "fixture-installation", installedPartId: "fixture-part" };
const currentConfiguration = { ...configuration, independentlyReviewed: true };
const procedure = {
  id: "fixture-process", revision: "procedure-r2", state: "PUBLISHED", separatelyReviewed: true,
  source: { id: source.id, revision: source.revision, evidence: { locator: "Synthetic page 1", sha256: "a".repeat(64) } },
  grants: [grant],
  applicability: configuration,
  steps: [
    { id: "initial", phase: "PRECONDITION", dependsOn: [] },
    { id: "safe-state", phase: "SAFETY", dependsOn: ["initial"] },
    { id: "operation-a", phase: "OPERATION", dependsOn: ["safe-state"] },
    { id: "operation-b", phase: "OPERATION", dependsOn: ["operation-a"] },
    { id: "postcheck", phase: "COMPLETION", dependsOn: ["operation-b"] },
  ].map((step, i) => ({ ...step, evidence: { locator: `Synthetic step ${i}`, sha256: "b".repeat(64) } })),
} as VerifiedProcedureDefinition;
const execution = { ...configuration, procedureId: procedure.id, procedureRevision: procedure.revision, executionId: "fixture-run" };
const evidence = procedure.steps.map((step, i): ProcedureExecutionEvidence => ({
  ...execution, stepId: step.id, result: "SATISFIED", independentlyReviewed: true,
  evidence: { locator: `Synthetic observation ${i}`, sha256: "c".repeat(64) }, observedAt: i * 2 + 1, validUntil: 9,
}));
const verify = (patch: Partial<Parameters<typeof verifyProcedureSequence>[0]> = {}) =>
  verifyProcedureSequence({ execution, currentConfiguration, definition: procedure, sources: [source], context: grant, evidence, now: 10, ...patch });

test("verifies only one revision-pinned chronological execution using distinct observations", () => {
  assert.deepEqual(verify({ evidence: evidence.slice().reverse() }), {
    status: "VERIFIED_COMPLETE", execution, source: procedure.source,
    verifiedStepIds: ["initial", "safe-state", "operation-a", "operation-b", "postcheck"],
  });
  assert.equal(verify({ currentConfiguration: { ...currentConfiguration, configurationRevision: 4 } }).status, "WITHHELD");
  assert.equal(verify({ currentConfiguration: { ...currentConfiguration, installedPartId: "replacement" } }).status, "WITHHELD");
});

test("rejects source revocation, competing active revisions and inappropriate permissions", () => {
  for (const sources of [[], [{ ...source, state: "WITHDRAWN" as const }], [source, { ...source, revision: "edition-5" }]]) {
    assert.deepEqual(verify({ sources }), { status: "WITHHELD", reason: "PROCEDURE_UNAVAILABLE" });
  }
  assert.deepEqual(verify({ context: { ...grant, tenantId: "another-tenant" } }), { status: "WITHHELD", reason: "PROCEDURE_UNAVAILABLE" });
  assert.deepEqual(verify({ definition: { ...procedure, separatelyReviewed: false } }), { status: "WITHHELD", reason: "PROCEDURE_UNAVAILABLE" });
});

test("blocks absent, failed or expired safety evidence before allowing completion", () => {
  for (const receipts of [
    evidence.filter(record => record.stepId !== "safe-state"),
    evidence.map(record => record.stepId === "safe-state" ? { ...record, result: "FAILED" as const } : record),
    evidence.map(record => record.stepId === "safe-state" ? { ...record, validUntil: 6 } : record),
  ]) assert.deepEqual(verify({ evidence: receipts }), { status: "WITHHELD", reason: "PREREQUISITE_UNSATISFIED", stepId: "safe-state" });
});

test("rejects missing, unordered, substituted or same-time steps and unverified completion", () => {
  assert.deepEqual(verify({ evidence: evidence.filter(record => record.stepId !== "operation-b") }),
    { status: "WITHHELD", reason: "SEQUENCE_INCOMPLETE", stepId: "operation-b" });
  for (const observedAt of [3, 5]) {
    assert.deepEqual(verify({ evidence: evidence.map(record => record.stepId === "operation-b" ? { ...record, observedAt } : record) }),
      { status: "WITHHELD", reason: "INVALID_SEQUENCE", stepId: "operation-b" });
  }
  assert.deepEqual(verify({ evidence: evidence.filter(record => record.stepId !== "postcheck") }),
    { status: "WITHHELD", reason: "COMPLETION_UNCONFIRMED", stepId: "postcheck" });
  assert.deepEqual(verify({ evidence: evidence.map(record => record.stepId === "operation-b" ? { ...record, stepId: "unlisted-substitute" } : record) }),
    { status: "WITHHELD", reason: "INVALID_EXECUTION_EVIDENCE" });
});

test("rejects invalid source dependency graphs and snapshots with no mandatory safety or completion", () => {
  for (const steps of [
    procedure.steps.filter(step => step.phase !== "SAFETY"),
    procedure.steps.filter(step => step.phase !== "COMPLETION"),
    procedure.steps.map(step => step.id === "operation-a" ? { ...step, dependsOn: ["operation-b"] } : step),
  ]) assert.deepEqual(verify({ definition: { ...procedure, steps } }), { status: "WITHHELD", reason: "INVALID_SEQUENCE" });
});

test("does not reuse another execution, stale procedure evidence or the same observation for two steps", () => {
  for (const changed of [
    { executionId: "prior-run" }, { procedureRevision: "procedure-r1" }, { configurationRevision: 2 },
    { independentlyReviewed: false }, { evidence: evidence[2].evidence },
  ]) {
    const receipts = evidence.map(record => record.stepId === "operation-b" ? { ...record, ...changed } : record);
    assert.deepEqual(verify({ evidence: receipts }), { status: "WITHHELD", reason: "INVALID_EXECUTION_EVIDENCE" });
  }
});

test("requires a condition named by a completion check to remain valid through that check", () => {
  const definition = {
    ...procedure,
    steps: procedure.steps.map(step => step.id === "postcheck"
      ? { ...step, dependsOn: [...step.dependsOn, "safe-state"] } : step),
  };
  const expiring = evidence.map(receipt => receipt.stepId === "safe-state"
    ? { ...receipt, validUntil: 8 } : receipt);
  assert.equal(verify({ evidence: expiring }).status, "VERIFIED_COMPLETE");
  assert.deepEqual(verify({ definition, evidence: expiring }), {
    status: "WITHHELD", reason: "PREREQUISITE_UNSATISFIED", stepId: "safe-state",
  });
  assert.equal(verify({ definition }).status, "VERIFIED_COMPLETE");
});

test("rejects a serialized false approval at every review boundary", () => {
  const approval = JSON.parse('"false"');
  assert.equal(verify({ currentConfiguration: { ...currentConfiguration, independentlyReviewed: approval } }).status, "WITHHELD");
  assert.equal(verify({ definition: { ...procedure, separatelyReviewed: approval } }).status, "WITHHELD");
  assert.equal(verify({ evidence: evidence.map(row => ({ ...row, independentlyReviewed: approval })) }).status, "WITHHELD");
});
