import assert from "node:assert/strict";
import test from "node:test";
import {
  selectVerifiedFastenerSpecification, type FastenerQuestion, type FastenerSourceRevision,
  type FastenerSpecification, type SpecificationGrant,
} from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const publicGrant = { use: "PUBLIC_ASSISTANT" } as const;
const researchGrant = { use: "INTERNAL_RESEARCH" } as const;
const source: FastenerSourceRevision = { id: "synthetic-manual", revision: "v2", state: "PUBLISHED", grants: [publicGrant] };
const assertion: FastenerSpecification = {
  id: "synthetic-front-left", independentlyVerified: true, state: "PUBLISHED",
  source: { id: source.id, revision: source.revision, locator: "Synthetic table A, row 2", evidenceSha256: "a".repeat(64) },
  grants: [publicGrant],
  applicability: {
    makeId: "synthetic-make", modelId: "synthetic-model", years: { first: 2020, last: 2021 },
    production: { first: "2020-04-01", last: "2021-05-31" }, engineId: "engine-b",
    componentId: "fixture-caliper", componentPosition: "front-left",
    fastenerId: "bracket-fastener", installedPartId: "fixture-part-2", configuration: "MODIFIED", fastenerCondition: "NEW",
  },
  tightening: {
    lubrication: "SPECIFIED_LUBRICANT", lubricant: "synthetic compound", singleUse: true,
    sequence: ["upper", "lower"], stages: [{ kind: "TORQUE", value: 43, unit: "N·m" }, { kind: "ANGLE", value: 76, unit: "deg" }],
  },
};
const question: FastenerQuestion = {
  vehicle: {
    revision: 7, makeId: "synthetic-make", modelId: "synthetic-model", year: 2020, productionDate: "2020-04-01", engineId: "engine-b",
  },
  installed: {
    verified: true, vehicleRevision: 7, componentId: "fixture-caliper", componentPosition: "front-left",
    fastenerId: "bracket-fastener", installedPartId: "fixture-part-2", configuration: "MODIFIED", fastenerCondition: "NEW",
  },
};
const select = (input = question, assertions = [assertion], sources = [source], context: SpecificationGrant = publicGrant) =>
  selectVerifiedFastenerSpecification({ question: input, context, assertions, sources });

test("returns exact ordered torque and angle tied to the reviewed installation revision and source evidence", () => {
  assert.deepEqual(select(), {
    status: "VERIFIED", vehicleRevision: 7, tightening: assertion.tightening,
    evidence: [{ ...assertion.source, assertionId: assertion.id }],
  });
});

test("refuses wrong year, production boundary and similar components, positions and fasteners", () => {
  for (const variant of [
    { ...question, vehicle: { ...question.vehicle, year: 2019 } },
    { ...question, vehicle: { ...question.vehicle, productionDate: "2020-03-31" } },
    ...[
      { componentId: "fixture-caliper-guide" }, { componentPosition: "front-right" }, { fastenerId: "guide-fastener" },
      { installedPartId: "fixture-part-1" }, { configuration: "FACTORY" as const }, { fastenerCondition: "REUSED" as const },
    ].map(change => ({ ...question, installed: { ...question.installed!, ...change } })),
  ]) assert.deepEqual(select(variant), { status: "NO_VERIFIED_SPECIFICATION" });
});

test("asks for the exact missing prerequisites and requires the pinned reviewed installation", () => {
  assert.deepEqual(select({ ...question, vehicle: { ...question.vehicle, engineId: undefined, productionDate: "2020-04-31" } }),
    { status: "MISSING_PREREQUISITES", missing: ["engineId", "productionDate"] });
  assert.deepEqual(select({ ...question, installed: { ...question.installed!, vehicleRevision: 6 } }),
    { status: "MISSING_PREREQUISITES", missing: ["reviewedInstalledConfiguration"] });
  assert.deepEqual(select({ ...question, installed: { ...question.installed!, installedPartId: undefined } }),
    { status: "MISSING_PREREQUISITES", missing: ["installedPartId"] });
});

test("holds disagreements, even where only sequence, lubricant or single-use handling differs", () => {
  for (const change of [
    { stages: [{ kind: "TORQUE", value: 55, unit: "N·m" }] as const },
    { sequence: ["lower", "upper"] }, { lubricant: "other synthetic compound" }, { singleUse: false },
  ]) {
    const conflicting = { ...assertion, id: "synthetic-alternate", tightening: { ...assertion.tightening, ...change } };
    assert.deepEqual(select(question, [assertion, conflicting]), {
      status: "CONFLICTING_EVIDENCE",
      evidence: [{ ...assertion.source, assertionId: conflicting.id }, { ...assertion.source, assertionId: assertion.id }],
    });
  }
});

test("withholds incomplete, unverified, withdrawn or mismatched source revision records", () => {
  for (const row of [
    { ...assertion, independentlyVerified: false },
    { ...assertion, state: "QUARANTINED" as const },
    { ...assertion, source: { ...assertion.source, revision: "v1" } },
    { ...assertion, source: { ...assertion.source, evidenceSha256: "" } },
    { ...assertion, tightening: { ...assertion.tightening, stages: [{ kind: "ANGLE", value: 76, unit: "deg" }] as const } },
  ]) assert.deepEqual(select(question, [row]), { status: "NO_VERIFIED_SPECIFICATION" });
  assert.deepEqual(select(question, [assertion], [{ ...source, state: "WITHDRAWN" }]), { status: "NO_VERIFIED_SPECIFICATION" });
  assert.deepEqual(select(question, [assertion], [source, { ...source, state: "WITHDRAWN" }]),
    { status: "NO_VERIFIED_SPECIFICATION" });
  assert.deepEqual(select(question, [assertion], []), { status: "NO_VERIFIED_SPECIFICATION" });
});

test("checks both publication grants and source permissions before revealing any evidence or unresolved qualifiers", () => {
  const tenantGrant = { use: "TENANT_AUTHORIZED", tenantId: "fixture-company" } as const;
  const privateRow = { ...assertion, grants: [tenantGrant] };
  const privateSource = { ...source, grants: [tenantGrant] };
  const missingContext = { ...question, vehicle: { ...question.vehicle, engineId: undefined } };
  assert.deepEqual(select(missingContext, [privateRow], [privateSource]), { status: "NO_VERIFIED_SPECIFICATION" });
  assert.deepEqual(select(question, [privateRow], [privateSource], { ...tenantGrant, tenantId: "other-company" }),
    { status: "NO_VERIFIED_SPECIFICATION" });
  assert.equal(select(question, [privateRow], [privateSource], tenantGrant).status, "VERIFIED");
  assert.equal(select(question, [{ ...assertion, grants: [researchGrant] }]).status, "NO_VERIFIED_SPECIFICATION");
  assert.equal(select(question, [assertion], [{ ...source, grants: [researchGrant] }]).status, "NO_VERIFIED_SPECIFICATION");
});

test("customer-private permissions distinguish customers inside the same tenant", () => {
  const grant = { use: "PRIVATE_CUSTOMER", tenantId: "fixture-company", customerId: "one" } as const;
  const rows = [{ ...assertion, grants: [grant] }];
  const sources = [{ ...source, grants: [grant] }];
  assert.equal(select(question, rows, sources, grant).status, "VERIFIED");
  assert.equal(select(question, rows, sources, { ...grant, customerId: "two" }).status, "NO_VERIFIED_SPECIFICATION");
});

test("rejects malformed matching grants and nonboolean approval from imported records", () => {
  for (const context of [
    { use: "UNREVIEWED" }, { use: "PUBLIC_ASSISTANT", tenantId: "private" },
    { use: "TENANT_AUTHORIZED", tenantId: "shop", customerId: "other" },
  ] as unknown as SpecificationGrant[]) {
    const grants = [context];
    assert.equal(select(question, [{ ...assertion, grants }], [{ ...source, grants }], context).status,
      "NO_VERIFIED_SPECIFICATION");
  }
  const imported = JSON.parse('{"independentlyVerified":"false"}');
  assert.equal(select(question, [{ ...assertion, ...imported }]).status, "NO_VERIFIED_SPECIFICATION");
});
