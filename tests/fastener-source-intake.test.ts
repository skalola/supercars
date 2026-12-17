import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { verifySyntheticFastenerIntake } from "../modules/mechanic-intelligence/domain/fastener-source-intake";
import { selectVerifiedFastenerSpecification, type FastenerSourceRevision } from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const digest = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");
const grant = { use: "TENANT_AUTHORIZED", tenantId: "fixture-tenant" } as const;
const source: FastenerSourceRevision = { id: "synthetic-manual", revision: "r2", state: "PUBLISHED", grants: [grant] };
const claim = {
  id: "synthetic-bracket",
  applicability: {
    makeId: "synthetic-maker", modelId: "synthetic-model", years: { first: 2025, last: 2026 },
    componentId: "fixture-bracket", componentPosition: "left", fastenerId: "fixture-bolt",
    installedPartId: "fixture-part", configuration: "FACTORY", fastenerCondition: "NEW",
  },
  tightening: { lubrication: "DRY", singleUse: true, sequence: ["left", "right"],
    stages: [{ kind: "TORQUE", value: 12, unit: "lbf·in" }, { kind: "ANGLE", value: 42, unit: "deg" }] },
};
const identity = { format: "synthetic-fastener-jsonl/1", id: source.id, revision: source.revision };
const sourceLine = JSON.stringify(claim);
const document = Buffer.from(JSON.stringify(identity) + "\r\n" + sourceLine + "\r\n");
const registration = { source, documentSha256: digest(document), locator: "fixture://mechanical-test" };
const request = { id: claim.id, line: 2, claim, grants: [grant] };

test("verifies exact evidence bytes and publishes ordered canonical units to the existing selector", () => {
  const [result] = verifySyntheticFastenerIntake(registration, document, [request]);
  assert.equal(result.status, "VERIFIED");
  const { assertion } = result;
  assert.equal(assertion.source.evidenceSha256, digest(sourceLine));
  assert.equal(assertion.source.locator, registration.locator + "#L2");
  assert.deepEqual(assertion.tightening.stages, [
    { kind: "TORQUE", value: 1.3558179483314004, unit: "N·m" }, { kind: "ANGLE", value: 42, unit: "deg" },
  ]);
  const question = {
    vehicle: { revision: 7, makeId: "synthetic-maker", modelId: "synthetic-model", year: 2025 },
    installed: {
      vehicleRevision: 7, verified: true, componentId: "fixture-bracket", componentPosition: "left",
      fastenerId: "fixture-bolt", installedPartId: "fixture-part", configuration: "FACTORY", fastenerCondition: "NEW",
    } as const,
  };
  const select = (sources: FastenerSourceRevision[]) =>
    selectVerifiedFastenerSpecification({ question, context: grant, assertions: [assertion], sources }).status;
  assert.equal(select([source]), "VERIFIED");
  assert.equal(select([{ ...source, state: "WITHDRAWN" }]), "NO_VERIFIED_SPECIFICATION");
});

test("quarantines modified bytes, revision errors, unapproved grants, and mismatched evidence", () => {
  const result = (input: Parameters<typeof verifySyntheticFastenerIntake>[2][number] = request, manifest = registration, bytes = document) =>
    verifySyntheticFastenerIntake(manifest, bytes, [input])[0];
  assert.deepEqual(result(request, registration, Buffer.concat([document, Buffer.from(" ")])),
    { status: "QUARANTINED", id: claim.id, reason: "SOURCE_DIGEST" });
  for (const [actual, reason] of [
    [result(request, { ...registration, source: { ...source, revision: "r1" } }), "REVISION_MISMATCH"],
    [result(request, { ...registration, source: { ...source, state: "WITHDRAWN" } }), "SOURCE_AUTHORITY"],
    [result({ ...request, grants: [{ ...grant, tenantId: "another" }] }), "UNAUTHORIZED_USE"],
    [verifySyntheticFastenerIntake(registration, document, [{ ...request, grants: [{ use: "PUBLIC_ASSISTANT" }] }])[0], "UNAUTHORIZED_USE"],
    [result({ ...request, line: 1 }), "ROW_IDENTITY"],
    [result({ ...request, claim: { ...claim, applicability: { ...claim.applicability, componentPosition: "right" } } }), "EVIDENCE_MISMATCH"],
    [result({ ...request, claim: { ...claim, tightening: { ...claim.tightening, sequence: ["right", "left"] } } }), "EVIDENCE_MISMATCH"],
  ] as const) assert.deepEqual(actual, { status: "QUARANTINED", id: claim.id, reason });
});

test("quarantines ambiguous identities and incompatible source units", () => {
  const duplicated = Buffer.concat([document, Buffer.from(sourceLine)]);
  const [duplicate] = verifySyntheticFastenerIntake({ ...registration, documentSha256: digest(duplicated) }, duplicated, [request]);
  assert.deepEqual(duplicate, { status: "QUARANTINED", id: claim.id, reason: "ROW_IDENTITY" });
  const malformed = Buffer.from(JSON.stringify(identity) + "\n" + sourceLine.replace("lbf·in", "psi"));
  const [badUnit] = verifySyntheticFastenerIntake({ ...registration, documentSha256: digest(malformed) }, malformed, [request]);
  assert.deepEqual(badUnit, { status: "QUARANTINED", id: claim.id, reason: "INVALID_ROW" });
});
