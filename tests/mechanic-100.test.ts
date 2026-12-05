import assert from "node:assert/strict";
import test from "node:test";
import { diagnosticCoverageReport } from "@/modules/mechanic-intelligence/application/diagnostic-coverage-report";
import { getAutomotiveCompetency } from "@/modules/mechanic-intelligence/domain/automotive-competencies";
import { getMechanic100Family, getMechanic100FamilySources, mechanic100Coverage } from "@/modules/mechanic-intelligence/domain/mechanic-100";
import { mechanic100Plan } from "@/modules/mechanic-intelligence/domain/mechanic-100-plan";
import { mechanic100Seed } from "@/modules/mechanic-intelligence/domain/mechanic-100-seed";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { getEngineeringAssertion } from "@/modules/mechanic-intelligence/domain/engineering-assertions";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("Mechanic 100 uses valid shared system IDs and reports planned and source-backed families separately", () => {
  const familyIds = Object.values(mechanic100Plan).flat();
  const systemIds = new Set(VEHICLE_SYSTEM_KNOWLEDGE.map(({ id }) => id));
  assert.equal(new Set(familyIds).size, familyIds.length);
  assert.equal(familyIds.length, 101);
  assert.ok(Object.keys(mechanic100Plan).every((system) => systemIds.has(system)));
  const coverage = mechanic100Coverage();
  assert.equal(coverage.total, familyIds.length);
  assert.equal(coverage.sourceBacked, Object.keys(mechanic100Seed).length);
  assert.equal(coverage.planned, coverage.total - coverage.sourceBacked);
  assert.equal(coverage.bySystem.reduce((sum, row) => sum + row.total, 0), coverage.total);
  assert.equal(coverage.bySystem.reduce((sum, row) => sum + row.sourceBacked, 0), coverage.sourceBacked);
  for (const [system, ids] of Object.entries(mechanic100Plan)) {
    for (const id of ids.filter(id => !Object.hasOwn(mechanic100Seed, id))) {
      assert.deepEqual(getMechanic100Family(id), { id, system, status: "PLANNED" });
    }
  }
  assert.equal(getMechanic100Family("unknown-family"), undefined);
});

test("source-backed families point to scoped sources and distinguish hypotheses without assuming an outcome", () => {
  for (const id of Object.keys(mechanic100Seed)) {
    const entry = getMechanic100Family(id);
    assert.ok(entry?.status === "SOURCE_BACKED", id);
    assert.equal(entry.technicalReview, entry.family.reviewTrack === "OWNER_TEST" ? "PENDING_OWNER_TEST" : "PENDING_INDEPENDENT_REVIEW", id);
    const { family } = entry;
    assert.equal(new Set(family.competencyIds).size, family.competencyIds.length, id);
    assert.ok(family.competencyIds.every((competencyId) => getAutomotiveCompetency(competencyId)), id);
    assert.ok(family.symptomVariants.length > 1, id);
    assert.ok(family.architectures.length && family.requirements.length && family.relatedSystems.length, id);
    assert.ok(family.verifiedFinding && family.escalation, id);
    assert.ok(family.hypotheses.length && family.checks.length, id);
    const hypotheses = new Set(family.hypotheses.map(({ id }) => id));
    assert.equal(hypotheses.size, family.hypotheses.length, id);
    assert.equal(new Set(family.checks.map(({ id }) => id)).size, family.checks.length, id);
    assert.ok(family.hypotheses.every(({ supports, contradicts, sources }) => supports.length && contradicts.length && sources.length), id);
    for (const { supports, contradicts } of family.hypotheses) {
      const observationIds = [...supports, ...contradicts].map(({ id }) => id);
      assert.equal(new Set(observationIds).size, observationIds.length, id);
      assert.ok([...supports, ...contradicts].every(({ description }) => description), id);
    }
    assert.ok(family.checks.every(({ prerequisite, safety, distinguishes, sources }) =>
      prerequisite && safety && sources.length && distinguishes.length && distinguishes.every((target) => hypotheses.has(target))), id);
    assert.ok(family.checks.every(({ engineeringAssertionIds }) =>
      engineeringAssertionIds?.every((assertionId) => getEngineeringAssertion(assertionId)) ?? true), id);
    assert.ok(family.hypotheses.every(({ id }) => family.checks.some(({ distinguishes }) => distinguishes.includes(id))));
    const sources = getMechanic100FamilySources(family);
    assert.ok(sources.length && sources.every(({ href, revision, applicability, use }) =>
      href.startsWith("https://") && revision && applicability && use === "PUBLIC_LINK_REFERENCE"), id);
  }
});

test("low fuel pressure and diesel filter loading retrieve separately and keep diesel applicability", () => {
  assert.equal(retrieveDiagnosticFamily(["Fuel pressure drops under acceleration."], ["fuel-delivery"])?.id, "low-fuel-pressure");
  const filter = retrieveDiagnosticFamily(["The DPF regeneration failed."], ["diesel"]);
  assert.equal(filter?.id, "diesel-filter-loading");
  assert.deepEqual(filter?.family.architectures, ["DIESEL"]);
  assert.equal(retrieveDiagnosticFamily(["The DPF regeneration failed."], ["fuel-delivery"]), undefined);
  const def = retrieveDiagnosticFamily(["Exhaust fluid system fault."], ["diesel"]);
  assert.equal(def?.id, "def-warning-or-derate");
  assert.deepEqual(def?.family.architectures, ["DIESEL"]);
  const coldStart = retrieveDiagnosticFamily(["Diesel hard start when cold."], ["diesel"]);
  assert.equal(coldStart?.id, "diesel-hard-cold-start");
  assert.deepEqual(coldStart?.family.architectures, ["DIESEL"]);
  const rail = retrieveDiagnosticFamily(["Commanded rail pressure differs from actual."], ["diesel"]);
  assert.equal(rail?.id, "diesel-rail-pressure-disagreement");
  assert.deepEqual(rail?.family.architectures, ["DIESEL"]);
});

test("diagnostic coverage counts explicit links separately from engineering candidates and technical review", () => {
  const report = diagnosticCoverageReport();
  const foundation = report.domains.filter(({ phase }) => phase === "FOUNDATION").flatMap(({ coverage }) => coverage);
  const linkedConcepts = new Set(report.families.flatMap(({ competencyIds }) => competencyIds));
  assert.equal(report.summary.foundationConcepts, foundation.length);
  assert.equal(report.summary.conceptsWithLinkedDiagnosticFamilies, linkedConcepts.size);
  assert.equal(report.summary.conceptsWithEngineeringCandidates, foundation.filter(({ engineeringCandidates }) => engineeringCandidates > 0).length);
  assert.equal(report.summary.sourceBackedFamilies, mechanic100Coverage().sourceBacked);
  assert.equal(report.summary.familiesPendingIndependentReview + report.summary.familiesPendingOwnerTest, report.families.length);
  assert.equal(report.families.find(({ id }) => id === "shift-flare")?.technicalReview, "PENDING_OWNER_TEST");

  const cranking = foundation.find(({ id }) => id === "battery-starting-load");
  assert.ok(cranking?.diagnosticFamilyIds.includes("slow-crank"));
  assert.ok(!cranking?.diagnosticFamilyIds.includes("ac-only-charging-failure"));
  const automaticHandling = foundation.find(({ id }) => id === "automatic-unit-handling");
  assert.ok(automaticHandling && automaticHandling.engineeringCandidates > 0);
  assert.ok(automaticHandling.diagnosticFamilyIds.includes("harsh-shift"));
  assert.deepEqual(foundation.find(({ id }) => id === "manual-transaxle")?.diagnosticFamilyIds, ["differential-noise-on-coast"]);
  assert.deepEqual(foundation.find(({ id }) => id === "cabin-electrical-functions")?.diagnosticFamilyIds, ["power-window-inoperative"]);
  assert.deepEqual(report.families.find(({ id }) => id === "ac-only-charging-failure")?.competencyIds, []);
  assert.ok(report.domains.find(({ code }) => code === "L3")?.phase === "PLANNED");
});
