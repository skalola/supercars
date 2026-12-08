import assert from "node:assert/strict";
import test from "node:test";
import {
  automotiveCompetencyCoverage,
  getAutomotiveCompetency,
  listAutomotiveCompetenciesForSystem,
} from "@/modules/mechanic-intelligence/domain/automotive-competencies";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { engineeringEvidenceCoverage, getEngineeringEvidenceForReview, listEngineeringEvidenceForReview } from "@/modules/mechanic-intelligence/domain/engineering-assertions";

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
  const assertions = concepts.flatMap(({ id }) => listEngineeringEvidenceForReview(id));
  const distinct = new Map(assertions.map((assertion) => [assertion.id, assertion]));
  assert.equal(distinct.size, 192);
  for (const assertion of distinct.values()) {
    assert.equal(assertion.reviewStatus, "PENDING_INDEPENDENT_REVIEW");
    assert.equal(assertion.source.use, "INTERNAL_REVIEW");
    assert.ok(assertion.assumptions.length > 0);
    if (assertion.applicability === "GENERAL_ENGINEERING_MODEL") {
      assert.equal(assertion.source.license, "BSD-3-Clause");
      assert.ok(assertion.source.url.includes(`/blob/${assertion.source.revision}/`));
      assert.ok(assertion.inputs.every(({ unit }) => unit.length > 0));
    } else if ("rightsUrl" in assertion.source) {
      assert.ok(assertion.source.rightsUrl.startsWith("https://"));
    } else {
      assert.equal(assertion.source.rightsBasis, "Public reference link and original summary");
    }
    for (const id of assertion.competencyIds) {
      assert.deepEqual(listEngineeringEvidenceForReview(id).find((entry) => entry.id === assertion.id), assertion);
    }
  }
  assert.equal(getEngineeringEvidenceForReview("unknown"), undefined);
  const enginePerformance = automotiveCompetencyCoverage().domains.find(({ code }) => code === "A8")!;
  assert.ok(enginePerformance.concepts.every(({ id }) => getEngineeringEvidenceForReview(id)!.total > 0));
});

test("the evidence inventory separates staged relationships from provider-review candidates", () => {
  const report = engineeringEvidenceCoverage();
  assert.equal(report.assertions, 192);
  assert.equal(report.sources, 131);
  for (const domain of report.domains.filter(({ code }) => ["A4", "A5", "A6"].includes(code))) {
    assert.equal(domain.conceptsWithoutCandidates, 0);
    assert.ok(domain.coverage.every(({ candidates, providerReviewCandidates }) => candidates > 0 && providerReviewCandidates === 0));
  }
  const { assertions } = getEngineeringEvidenceForReview("steering-force-path")!;
  assert.equal(assertions[0].source.id, "project-chrono");
  assert.match(assertions[0].source.url, /\/blob\/9\.0\.0\/.*ChRackPinion\.cpp/);
  assert.equal(report.domains.find(({ code }) => code === "A8")?.conceptsWithoutCandidates, 0);
  const gaps = report.domains.flatMap(({ coverage }) => coverage).filter(({ candidates }) => candidates === 0);
  assert.equal(gaps.length, 0);
  for (const id of ["automatic-unit-handling", "cabin-air-distribution"]) {
    const { assertions } = getEngineeringEvidenceForReview(id)!;
    assert.equal(assertions[0].applicability, "SCOPED_SOURCE_EXAMPLE");
    assert.equal("lookupPhrases" in assertions[0], false);
  }
});

test("the Toyota throttle plot is retrievable for A8 review with its calibration scope intact", () => {
  for (const competency of ["engine-control-feedback", "driveability-observations"]) {
    const figure = listEngineeringEvidenceForReview(competency).find(entry => entry.id === "throttle-feedback-and-mechanical-angle");
    assert.ok(figure);
    assert.equal(figure.applicability, "SCOPED_SOURCE_EXAMPLE");
    assert.equal(figure.source.use, "INTERNAL_REVIEW");
    assert.equal("lookupPhrases" in figure, false);
  }
});

test("reviewers can retrieve every assertion beyond the first twelve without overlap", () => {
  const id = "head-valve-motion";
  const first = getEngineeringEvidenceForReview(id)!;
  assert.equal(first.nextOffset, 12);
  const ids = listEngineeringEvidenceForReview(id).map(entry => entry.id);
  assert.equal(ids.length, first.total);
  assert.equal(new Set(ids).size, first.total);
  assert.deepEqual(getEngineeringEvidenceForReview(id, 12)?.assertions.map(entry => entry.id), ids.slice(12, 24));
  assert.equal(getEngineeringEvidenceForReview(id, first.total)?.nextOffset, null);
  assert.throws(() => getEngineeringEvidenceForReview(id, -1), /offset/);
});
