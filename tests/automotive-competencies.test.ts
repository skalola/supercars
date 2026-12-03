import assert from "node:assert/strict";
import test from "node:test";
import {
  automotiveCompetencyCoverage,
  getAutomotiveCompetency,
  listAutomotiveCompetenciesForSystem,
} from "@/modules/mechanic-intelligence/domain/automotive-competencies";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { getEngineeringEvidenceForReview } from "@/modules/mechanic-intelligence/domain/engineering-assertions";

test("A1 through A8 have original concepts across every specification category", () => {
  const report = automotiveCompetencyCoverage();
  const core = report.domains.filter(({ phase }) => phase === "FOUNDATION");
  assert.equal(report.referenceUse, "TAXONOMY_ONLY");
  const expected = { A1: "ABCDE", A2: "ABC", A3: "ABCDEF", A4: "ABCD", A5: "ABCD", A6: "ABCDE", A7: "ABC", A8: "ABCDE" };
  assert.deepEqual(Object.fromEntries(core.map(({ code, concepts }) =>
    [code, [...new Set(concepts.map(({ section }) => section))].sort().join("")])), expected);
  const ids = core.flatMap(({ concepts }) => concepts.map(({ id }) => id));
  assert.equal(new Set(ids).size, ids.length);
  const planned = report.domains.filter(({ phase }) => phase === "PLANNED");
  assert.deepEqual(planned.map(({ code }) => code), ["A9", "L1", "L2", "L3", "L4", "G1", "P2"]);
  assert.ok(planned.every(({ concepts }) => concepts.length === 0));
});

test("concept links resolve to existing guides, and missing links remain explicit", () => {
  const systemIds = new Set(VEHICLE_SYSTEM_KNOWLEDGE.map(({ id }) => id));
  const concepts = automotiveCompetencyCoverage().domains.flatMap(({ concepts }) => concepts);
  assert.ok(concepts.every(({ systemIds: links }) => links.every((id) => systemIds.has(id))));
  assert.deepEqual(getAutomotiveCompetency("automatic-internal-reactions")?.systemIds, []);
  assert.equal(getAutomotiveCompetency("unknown"), undefined);
  assert.deepEqual(listAutomotiveCompetenciesForSystem("hvac").map(({ domain }) => domain), ["A7", "A7", "A7"]);
});

test("engineering assertions are indexed across competencies and carry bounded review scope", () => {
  const concepts = automotiveCompetencyCoverage().domains.flatMap(({ concepts }) => concepts);
  const assertions = concepts.flatMap(({ id }) => getEngineeringEvidenceForReview(id)?.assertions ?? []);
  const distinct = new Map(assertions.map((assertion) => [assertion.id, assertion]));
  assert.equal(distinct.size, 13);
  for (const assertion of distinct.values()) {
    assert.equal(assertion.reviewStatus, "PENDING_INDEPENDENT_REVIEW");
    assert.equal(assertion.source.use, "INTERNAL_REVIEW");
    assert.ok(assertion.assumptions.length > 0);
    if (assertion.applicability === "GENERAL_ENGINEERING_MODEL") {
      assert.equal(assertion.source.license, "BSD-3-Clause");
      assert.ok(assertion.source.url.includes(`/blob/${assertion.source.revision}/Modelica/`));
      assert.ok(assertion.inputs.every(({ unit }) => unit.length > 0));
    } else {
      assert.ok(assertion.source.rightsUrl.startsWith("https://"));
    }
    for (const id of assertion.competencyIds) {
      assert.deepEqual(getEngineeringEvidenceForReview(id)?.assertions.find((entry) => entry.id === assertion.id), assertion);
    }
  }
  assert.deepEqual(getEngineeringEvidenceForReview("cabin-electrical-functions")?.assertions, []);
  assert.equal(getEngineeringEvidenceForReview("unknown"), undefined);
  const enginePerformance = automotiveCompetencyCoverage().domains.find(({ code }) => code === "A8")!;
  assert.ok(enginePerformance.concepts.every(({ id }) => getEngineeringEvidenceForReview(id)!.total > 0));
});
