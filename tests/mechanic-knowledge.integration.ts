import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { evaluateMechanic, evaluateCommercialIntelligence } from "@/modules/intelligence-orchestration/application/evaluate-intelligence";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import type { ReportedSymptom, VehicleConfigurationReference } from "@/modules/mechanic-intelligence/domain/contracts";
import type { MechanicKnowledgeBundle } from "@/modules/mechanic-intelligence/domain/knowledge-bundle";
import { importReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-import";
import { readReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-read";
import { stageNhtsaCampaignReferences } from "@/modules/mechanic-intelligence/infrastructure/recall-staging";
import type { VehicleResolution } from "@/modules/vehicle-resolution/domain/contracts";

test("isolated knowledge migration supports held-for-review evidence, scoped evaluation and idempotent recall staging", {
  skip: !process.env.TEST_MECHANIC_KNOWLEDGE_DATABASE_URL,
}, async (t) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.TEST_MECHANIC_KNOWLEDGE_DATABASE_URL! } } });
  const scope = `fixture-${randomUUID()}`;
  const now = new Date("2026-12-01T12:00:00.000Z");
  const make = await db.make.create({ data: { name: scope, slug: scope } });
  const scopeKey = JSON.stringify([scope, "fixture", 2022]);
  t.after(async () => {
    await db.mechanicRecallSnapshot.deleteMany({ where: { scopeKey } });
    await db.mechanicDiagnosticRule.deleteMany({ where: { source: { code: scope } } });
    await db.mechanicKnowledgeSource.deleteMany({ where: { code: scope } });
    await db.modelVariant.deleteMany({ where: { model: { makeId: make.id } } });
    await db.model.deleteMany({ where: { makeId: make.id } });
    await db.make.delete({ where: { id: make.id } });
    await db.$disconnect();
  });
  const model = await db.model.create({ data: { name: "Fixture", slug: "fixture", makeId: make.id } });
  const variant = await db.modelVariant.create({ data: { modelId: model.id, name: "Fixture Variant", slug: "fixture-variant" } });
  const bundle: MechanicKnowledgeBundle = {
    source: { code: scope, revision: "1", name: "Synthetic evidence", url: "https://example.com/fixture", sourceType: "TRUSTED_REFERENCE",
      license: "SYNTHETIC", rightsReference: "fixture-only", organizationId: scope, approvedUses: ["B2B_API"] },
    review: { author: "fixture-author", reviewer: "fixture-reviewer", reviewReference: "fixture-review", reviewedAt: now.toISOString(),
      validUntil: "2026-12-02T12:00:00Z" },
    rules: [{ code: "fixture-check", kind: "SUGGESTED_INSPECTION", modelId: model.id, yearFrom: 2022, yearTo: 2022, marketCode: "US",
      variantId: variant.id, equipmentCodes: ["fixture-equipment"], symptomCode: "fixture-symptom", priority: "IMMEDIATE",
      title: "Synthetic inspection", verificationCheck: "Confirm the fixture test condition.", evidenceLocator: "fixture-page-1" }],
  };
  await assert.rejects(importReviewedMechanicKnowledge(db, { ...bundle, review: { ...bundle.review, reviewer: bundle.review.author } }, now));
  const added = await importReviewedMechanicKnowledge(db, bundle, now);
  assert.equal(added.addedRules, 1);
  assert.equal((await importReviewedMechanicKnowledge(db, bundle, now)).addedRules, 0);
  await assert.rejects(importReviewedMechanicKnowledge(db, { ...bundle, rules: [{ ...bundle.rules[0], title: "Replaced text" }] }, now), /different content/);
  const vehicle = { makeId: make.id, makeName: make.name, makeSlug: make.slug, modelId: model.id, modelName: model.name,
    modelSlug: model.slug, year: 2022, variant: variant.name, match: "EXACT" as const };
  const configuration: VehicleConfigurationReference = {
    makeId: make.id, modelId: model.id, variantId: variant.id, year: 2022, region: "US", engineCode: null,
    transmission: null, drivetrain: null, factoryEquipmentCodes: ["fixture-equipment"], installedComponentIds: [],
    unresolvedAttributes: [], evidenceIds: ["fixture-equipment-proof"],
  };
  const symptoms: ReportedSymptom[] = [{ code: "fixture-symptom", description: "Synthetic symptom", reportedBy: "OWNER", observedAt: null, mileage: null }];
  const read = { profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, organizationId: scope, use: "B2B_API" as const, vehicle, configuration,
    confirmedEquipmentCodes: ["fixture-equipment"], symptoms, now };
  assert.deepEqual(await readReviewedMechanicKnowledge(db, { ...read, organizationId: "foreign" }), { recommendations: [], evidence: [] });
  assert.deepEqual(await readReviewedMechanicKnowledge(db, { ...read, configuration: undefined }), { recommendations: [], evidence: [] });
  assert.deepEqual(await readReviewedMechanicKnowledge(db, { ...read, confirmedEquipmentCodes: undefined }), { recommendations: [], evidence: [] });
  assert.deepEqual(await readReviewedMechanicKnowledge(db, { ...read, use: "B2B_DISPLAY" }), { recommendations: [], evidence: [] });
  assert.deepEqual(await readReviewedMechanicKnowledge(db, { ...read, now: new Date(bundle.review.validUntil) }), { recommendations: [], evidence: [] });
  const resolution: VehicleResolution = { contractVersion: "1.0.0", mode: "MODEL", status: "RESOLVED", vin: null,
    candidate: vehicle, candidates: [vehicle], unresolvedAttributes: [], evidence: [] };
  const request = { product: "MECHANIC" as const, vehicle: { mode: "MODEL" as const, make: make.name, model: model.name }, symptoms };
  const repositories = {
    async mechanicRecommendations() { return readReviewedMechanicKnowledge(db, read); },
    async maintenanceRules() { return []; }, async fitmentPart() { return null; },
  };
  const result = await evaluateMechanic(request, resolution, vehicle, repositories);
  assert.equal(result.disposition, "ACTION");
  assert.equal(result.recommendations[0].priority, "IMMEDIATE");
  assert.equal(result.recommendations[0].evidenceIds[0], result.evidence[0].id);
  assert.deepEqual(result.recommendations[0].relatedPartTypeIds, []);
  const commercial = await evaluateCommercialIntelligence({ request, resolution, repositories });
  assert.ok(!("error" in commercial));
  assert.deepEqual(commercial.codes, ["BENCHMARK_GATE_NOT_MET"]);

  const recallScope = { make: scope, model: "Fixture", year: 2022 };
  const first = await stageNhtsaCampaignReferences(recallScope, { db, now, fetcher: async () => Response.json({
    results: [{ NHTSACampaignNumber: "12V176000", Component: "Fixture component", Summary: "Text excluded from staging." }],
  }) });
  assert.equal(first.status, "STAGED");
  const recent = await stageNhtsaCampaignReferences(recallScope, { db, now, fetcher: async () => { throw new Error("unexpected refresh"); } });
  assert.equal(recent.status, "RECENT_SNAPSHOT");
  assert.deepEqual(recent.campaignIds, ["12V176000"]);
  await assert.rejects(stageNhtsaCampaignReferences(recallScope, { db, now: new Date("2026-12-03T12:00:00Z"),
    fetcher: async () => new Response(null, { status: 503 }) }), /unavailable/);
  assert.equal((await db.mechanicRecallSnapshot.findUniqueOrThrow({ where: { scopeKey } })).checkedAt.toISOString(), now.toISOString());
});
