import assert from "node:assert/strict";
import test from "node:test";
import { getMechanic100Family, getMechanic100FamilySources, mechanic100Coverage } from "@/modules/mechanic-intelligence/domain/mechanic-100";
import { mechanic100Plan } from "@/modules/mechanic-intelligence/domain/mechanic-100-plan";
import { mechanic100Seed } from "@/modules/mechanic-intelligence/domain/mechanic-100-seed";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { getEngineeringAssertion } from "@/modules/mechanic-intelligence/domain/engineering-assertions";

test("Mechanic 100 uses valid shared system IDs and reports planned and source-backed families separately", () => {
  const familyIds = Object.values(mechanic100Plan).flat();
  const systemIds = new Set(VEHICLE_SYSTEM_KNOWLEDGE.map(({ id }) => id));
  assert.equal(new Set(familyIds).size, 100);
  assert.equal(familyIds.length, 100);
  assert.ok(Object.keys(mechanic100Plan).every((system) => systemIds.has(system)));
  const coverage = mechanic100Coverage();
  assert.equal(coverage.total, 100);
  assert.equal(coverage.sourceBacked, Object.keys(mechanic100Seed).length);
  assert.equal(coverage.planned, coverage.total - coverage.sourceBacked);
  assert.equal(coverage.bySystem.reduce((sum, row) => sum + row.total, 0), coverage.total);
  assert.equal(coverage.bySystem.reduce((sum, row) => sum + row.sourceBacked, 0), coverage.sourceBacked);
  assert.deepEqual(getMechanic100Family("evaporator-icing"), { id: "evaporator-icing", system: "hvac", status: "PLANNED" });
  assert.equal(getMechanic100Family("unknown-family"), undefined);
});

test("source-backed families point to scoped sources and distinguish hypotheses without assuming an outcome", () => {
  for (const id of Object.keys(mechanic100Seed)) {
    const entry = getMechanic100Family(id);
    assert.ok(entry?.status === "SOURCE_BACKED", id);
    assert.equal(entry.technicalReview, "PENDING_INDEPENDENT_REVIEW", id);
    const { family } = entry;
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
