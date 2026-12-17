import assert from "node:assert/strict";
import test from "node:test";
import { verifyProcedureSequence, type ProcedureExecutionEvidence, type VerifiedProcedureDefinition, type VerifiedProcedureStep }
  from "../modules/mechanic-intelligence/domain/verified-procedure-sequence";
import type { FastenerSourceRevision } from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const grant = { use: "TENANT_AUTHORIZED", tenantId: "synthetic-transfer" } as const;
const source: FastenerSourceRevision = {
  id: "synthetic-service-instructions", revision: "edition-8", state: "PUBLISHED", grants: [grant],
};
const configuration = {
  vehicleId: "fixture-vin", configurationRevision: 4, installationId: "workshop-bay", installedPartId: "fixture-assembly",
};

function pointer(locator: string, digestDigit: string) {
  return { locator, sha256: digestDigit.repeat(64) };
}

function fixture(id: string, steps: readonly Omit<VerifiedProcedureStep, "evidence">[]) {
  const definition: VerifiedProcedureDefinition = {
    id, revision: "r3", state: "PUBLISHED", separatelyReviewed: true, applicability: configuration, grants: [grant],
    source: { id: source.id, revision: source.revision, evidence: pointer("procedure-document", "a") },
    steps: steps.map(step => ({ ...step, evidence: pointer(`instruction:${step.id}`, "b") })),
  };
  const execution = {
    ...configuration, procedureId: definition.id, procedureRevision: definition.revision, executionId: `run:${id}`,
  };
  const evidence = steps.map((step, index): ProcedureExecutionEvidence => ({
    ...execution, stepId: step.id, independentlyReviewed: true, result: "SATISFIED",
    evidence: pointer(`observation:${step.id}`, (index + 1).toString(16)), observedAt: 10 * (index + 1),
    ...((step.phase === "PRECONDITION" || step.phase === "SAFETY") ? { validUntil: 100 } : {}),
  }));
  return {
    definition, evidence,
    verify: (receipts: readonly ProcedureExecutionEvidence[] = evidence) => verifyProcedureSequence({
      currentConfiguration: { ...configuration, independentlyReviewed: true },
      execution, definition, sources: [source], context: grant, evidence: receipts, now: 100,
    }),
  };
}

const supportedLoad = fixture("supported-load", [
  { id: "confirm-fixture", phase: "PRECONDITION", dependsOn: [] },
  { id: "confirm-restraint", phase: "SAFETY", dependsOn: ["confirm-fixture"] },
  { id: "exchange-carrier", phase: "OPERATION", dependsOn: ["confirm-restraint"] },
  { id: "record-clearance", phase: "COMPLETION", dependsOn: ["exchange-carrier", "confirm-restraint"] },
]);

const isolatedSupply = fixture("isolated-supply", [
  { id: "identify-source", phase: "PRECONDITION", dependsOn: [] },
  { id: "verify-isolation", phase: "SAFETY", dependsOn: ["identify-source"] },
  { id: "remove-cover", phase: "OPERATION", dependsOn: ["verify-isolation"] },
  { id: "replace-connector", phase: "OPERATION", dependsOn: ["remove-cover"] },
  { id: "confirm-cover-secured", phase: "COMPLETION", dependsOn: ["replace-connector"] },
  { id: "record-handoff", phase: "COMPLETION", dependsOn: ["confirm-cover-secured", "verify-isolation"] },
]);

test("a validity window includes its endpoint at the final directly dependent check", () => {
  for (const [transfer, stepId, lastUse] of [
    [supportedLoad, "confirm-restraint", 40], [isolatedSupply, "verify-isolation", 60],
  ] as const) {
    const receiptsUntil = (validUntil: number) =>
      transfer.evidence.map(receipt => receipt.stepId === stepId ? { ...receipt, validUntil } : receipt);
    assert.equal(transfer.verify(receiptsUntil(lastUse).reverse()).status, "VERIFIED_COMPLETE");
    assert.deepEqual(transfer.verify(receiptsUntil(lastUse - 1)), {
      status: "WITHHELD", reason: "PREREQUISITE_UNSATISFIED", stepId,
    });
  }
});

test("the last operation cannot inherit an expired configuration prerequisite", () => {
  const receipts = isolatedSupply.evidence.map(receipt => receipt.stepId === "identify-source"
    ? { ...receipt, validUntil: 39 } : receipt);
  assert.deepEqual(isolatedSupply.verify(receipts), {
    status: "WITHHELD", reason: "PREREQUISITE_UNSATISFIED", stepId: "identify-source",
  });
});

test("a claimed handoff cannot establish an earlier incomplete operation or completion check", () => {
  for (const [stepId, reason] of [
    ["replace-connector", "SEQUENCE_INCOMPLETE"], ["confirm-cover-secured", "COMPLETION_UNCONFIRMED"],
  ]) {
    for (const result of ["UNKNOWN", "FAILED"] as const) {
      const receipts = isolatedSupply.evidence.map(receipt => receipt.stepId === stepId ? { ...receipt, result } : receipt);
      assert.deepEqual(isolatedSupply.verify(receipts), { status: "WITHHELD", reason, stepId });
    }
    const missing = isolatedSupply.evidence.filter(receipt => receipt.stepId !== stepId);
    assert.deepEqual(isolatedSupply.verify(missing), { status: "WITHHELD", reason, stepId });
  }
});

test("a completion observation from another execution cannot verify the current run", () => {
  const receipts = supportedLoad.evidence.map(receipt => receipt.stepId === "record-clearance"
    ? { ...receipt, executionId: "expired-run" } : receipt);
  assert.deepEqual(supportedLoad.verify(receipts), { status: "WITHHELD", reason: "INVALID_EXECUTION_EVIDENCE" });
});

test("an instruction citation alone cannot prove execution completion", () => {
  const instruction = supportedLoad.definition.steps.at(-1)!;
  const receipts = supportedLoad.evidence.map(receipt => receipt.stepId === instruction.id
    ? { ...receipt, evidence: instruction.evidence } : receipt);
  assert.equal(supportedLoad.verify(receipts).status, "WITHHELD");
});
