import assert from "node:assert/strict";
import test from "node:test";
import { evaluateFitment } from "./fitment.mjs";

const configuration = { vehicleId: "vehicle", revision: 2, installed: [] };
const scope = { vehicleId: "vehicle", configurationRevision: 2 };
const authorization = { sourceId: "catalog", sourceRevision: 3 };
const direct = {
  id: "direct", kind: "FITMENT", partId: "replacement", position: "assembly", decision: "DIRECT",
  ...scope, ...authorization, requirements: [],
};
const sources = [
  { id: "catalog", revision: 3, status: "PUBLISHED", uses: ["FITMENT"] },
  { id: "measurement", revision: 1, status: "PUBLISHED", uses: ["FITMENT"] },
];
const dimensions = { kind: "DIMENSION", key: "clearance", operator: "MIN", value: 15, unit: "mm" };
const measurement = {
  key: "clearance", position: "assembly", value: 16, unit: "mm", ...scope,
  sourceId: "measurement", sourceRevision: 1,
};
const run = (overrides = {}) => evaluateFitment({
  partId: "replacement", position: "assembly", configuration, assertions: [direct], sources, ...overrides,
});

test("exact, authorized direct assertion is pinned to configuration and source revisions", () => {
  const result = run();
  assert.equal(result.status, "VERIFIED_DIRECT_FIT");
  assert.equal(result.configurationRevision, 2);
  assert.deepEqual(result.sourceRevisions, [{ id: "catalog", revision: 3 }]);
});

test("vehicle mismatch, stale configuration and revocation do not establish fitment", () => {
  for (const overrides of [
    { configuration: { ...configuration, vehicleId: "other" } },
    { configuration: { ...configuration, revision: 3 } },
    { sources: [{ ...sources[0], status: "WITHDRAWN" }] },
    { sources: [{ ...sources[0], revision: 4 }] },
    { sources: [{ ...sources[0], uses: [] }] },
  ]) assert.equal(run(overrides).status, "UNKNOWN");
});

test("verified dimensions are necessary when the source defines a hard constraint", () => {
  const assertions = [{ ...direct, requirements: [dimensions] }];
  const pass = run({ assertions, facts: [measurement] });
  assert.equal(pass.status, "VERIFIED_DIRECT_FIT");
  assert.deepEqual(pass.sourceRevisions, [{ id: "catalog", revision: 3 }, { id: "measurement", revision: 1 }]);
  assert.equal(run({ assertions, facts: [{ ...measurement, value: 14 }] }).status, "INCOMPATIBLE");
  for (const facts of [[], [{ ...measurement, unit: "cm" }], [{ ...measurement, vehicleId: "other" }],
    [measurement, { ...measurement, value: 14 }]]) {
    const unresolved = run({ assertions, facts });
    assert.equal(unresolved.status, "CONDITIONAL_FIT");
    assert.equal(unresolved.prerequisites[0].requirement.key, "clearance");
  }
});

test("missing definition and similarity-like attributes never prove direct fit", () => {
  assert.equal(run({ assertions: [{ ...direct, requirements: undefined }] }).status, "CONDITIONAL_FIT");
  assert.equal(run({ assertions: [], facts: [measurement], similarity: 1 }).status, "UNKNOWN");
});

test("electrical, mechanical, software, operating and installation requirements all apply", () => {
  const kinds = ["ELECTRICAL", "MECHANICAL", "SOFTWARE", "OPERATING_LIMIT", "INSTALLATION"];
  const requirements = kinds.map(kind => ({ kind, key: kind, operator: "EQ", value: "confirmed" }));
  const facts = kinds.map(kind => ({ ...measurement, unit: undefined, key: kind, value: "confirmed" }));
  const assertions = [{ ...direct, requirements }];
  assert.equal(run({ assertions, facts }).status, "VERIFIED_DIRECT_FIT");
  assert.equal(run({ assertions, facts: facts.slice(1) }).status, "CONDITIONAL_FIT");
});

test("companions must occupy their reviewed slot and have a known catalog identity", () => {
  const assertions = [{ ...direct, requirements: [{ kind: "COMPANION", position: "mount", partId: "adapter" }] }];
  const adapter = { slot: "mount", part: { catalogId: "adapter" }, status: "REVIEWED" };
  assert.equal(run({ assertions, configuration: { ...configuration, installed: [adapter] } }).status, "VERIFIED_DIRECT_FIT");
  for (const installed of [[], [{ ...adapter, status: "REPORTED" }], [{ ...adapter, status: "DISPUTED" }],
    [adapter, { ...adapter }], [{ ...adapter, part: { catalogId: null } }]]) {
    assert.equal(run({ assertions, configuration: { ...configuration, installed } }).status, "CONDITIONAL_FIT");
  }
});

test("an exclusion in scope blocks direct fit and a conflicting positive is never approved", () => {
  const exclusion = { ...direct, id: "exclusion", decision: "EXCLUDED" };
  assert.equal(run({ assertions: [exclusion] }).status, "INCOMPATIBLE");
  assert.equal(run({ assertions: [direct, exclusion] }).status, "UNKNOWN");
  assert.equal(run({ assertions: [direct, { ...exclusion, requirements: [dimensions] }] }).status, "CONDITIONAL_FIT");
});

test("supersession direction is explicit and interchange establishes candidacy only", () => {
  for (const kind of ["SUPERSESSION", "INTERCHANGE"]) {
    const assertions = [{ id: kind, kind, fromPartId: "old", partId: "replacement", position: "assembly", ...authorization }];
    assert.equal(run({ assertions, previousPartId: "old" }).status, "POTENTIAL_CANDIDATE");
    assert.equal(run({ assertions, previousPartId: "replacement", partId: "old" }).status, "UNKNOWN");
    assert.equal(run({ assertions }).status, "UNKNOWN");
  }
});

test("an unresolved or disputed installed target blocks direct fit even with a catalog assertion", () => {
  for (const part of [{ status: "DISPUTED" }, { status: "REVIEWED", unresolvedAttributes: ["mounting interface"] }]) {
    const result = run({ configuration: { ...configuration, installed: [{ ...part, slot: "assembly" }] } });
    assert.equal(result.status, "CONDITIONAL_FIT");
    assert.equal(result.prerequisites.at(-1).reason, "TARGET_CONFIGURATION_UNRESOLVED");
  }
});
