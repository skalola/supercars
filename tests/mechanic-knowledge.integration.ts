import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { evaluateMechanic, evaluateCommercialIntelligence } from "@/modules/intelligence-orchestration/application/evaluate-intelligence";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import type { ReportedSymptom, VehicleConfigurationReference } from "@/modules/mechanic-intelligence/domain/contracts";
import type { MechanicKnowledgeBundle } from "@/modules/mechanic-intelligence/domain/knowledge-bundle";
import { importReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-import";
import { checkMechanicSourceRevision } from "@/modules/mechanic-intelligence/infrastructure/mechanic-source-revision";
import { readReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-read";
import { stageNhtsaCampaignReferences } from "@/modules/mechanic-intelligence/infrastructure/recall-staging";
import type { VehicleResolution } from "@/modules/vehicle-resolution/domain/contracts";
import { rankVehicleInvestigation } from "@/modules/intelligence-orchestration/application/rank-vehicle-investigation";
import type { ReviewedMeasurementLimitBundle, UnresolvedDiagnosticFinding } from "@/modules/mechanic-intelligence/domain/reviewed-measurement-limits";
import { importReviewedMeasurementLimits } from "@/modules/mechanic-intelligence/infrastructure/mechanic-measurement-limit-import";
import { readReviewedMeasurementLimits } from "@/modules/mechanic-intelligence/infrastructure/mechanic-measurement-limit-read";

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

test("reviewed limits persist immutably and load in one bounded lookup for ranking", {
  skip: !process.env.TEST_MECHANIC_KNOWLEDGE_DATABASE_URL,
}, async (t) => {
  const db = new PrismaClient({
    datasources: { db: { url: process.env.TEST_MECHANIC_KNOWLEDGE_DATABASE_URL! } },
    log: [{ emit: "event", level: "query" }],
  });
  let queries = 0;
  db.$on("query", () => { queries += 1; });
  const code = `fixture-limits-${randomUUID()}`;
  const now = new Date("2026-12-03T12:00:00Z");
  const make = await db.make.create({ data: { name: code, slug: code } });
  t.after(async () => {
    await db.mechanicMeasurementLimit.deleteMany({ where: { makeSlug: code } });
    await db.mechanicKnowledgeSource.deleteMany({ where: { code: { in: [code, `${code}-other`] } } });
    await db.modelVariant.deleteMany({ where: { model: { makeId: make.id } } });
    await db.model.deleteMany({ where: { makeId: make.id } });
    await db.make.delete({ where: { id: make.id } });
    await db.$disconnect();
  });
  const model = await db.model.create({ data: { name: "Fixture", slug: "fixture", makeId: make.id } });
  const variant = await db.modelVariant.create({ data: {
    modelId: model.id, name: "Fixture Variant", slug: "fixture-variant", productionStartYear: 2022, productionEndYear: 2023,
  } });
  const familyId = "overnight-battery-discharge";
  const protocolId = "fixture-key-off";
  const bundle: ReviewedMeasurementLimitBundle = {
    source: { code, revision: "1", name: "Synthetic limits", url: "https://example.invalid/fixture", sourceType: "OEM",
      license: "SYNTHETIC", rightsReference: "fixture-only", organizationId: code, approvedUses: ["B2B_API"] },
    review: { author: "fixture-author", reviewer: "fixture-reviewer", reviewReference: "fixture-review",
      reviewedAt: now.toISOString(), validUntil: "2026-12-04T12:00:00Z" },
    limits: [
      { readingId: "post-wait-battery-discharge-current", unit: "mA", value: 10 },
      { readingId: "shutdown-wait-duration", unit: "s", value: 100 },
    ].map((limit) => ({ ...limit, familyId, protocolId, modelId: model.id, variantId: variant.id, makeSlug: code,
      year: 2022, marketCode: "US", equipmentCodes: ["fixture-equipped"], evidenceLocator: "fixture-page-1" })),
  };
  await assert.rejects(importReviewedMeasurementLimits(db, {
    ...bundle, limits: [{ ...bundle.limits[0], year: 2021 }],
  }, now), /outside the catalog/);
  assert.equal(await db.mechanicKnowledgeSource.count({ where: { code } }), 0);
  const imports = await Promise.all([importReviewedMeasurementLimits(db, bundle, now), importReviewedMeasurementLimits(db, bundle, now)]);
  assert.deepEqual(imports.map(({ addedLimits }) => addedLimits).sort(), [0, 2]);
  await assert.rejects(importReviewedMeasurementLimits(db, {
    ...bundle, limits: [{ ...bundle.limits[0], value: 50 }, bundle.limits[1]],
  }, now), /different content/);
  await assert.rejects(importReviewedMeasurementLimits(db, { ...bundle, source: { ...bundle.source, revision: "2" } }, now), /Retire/);
  const profile = MECHANIC_GENERAL_PROFILES.SERVICE_SHOP;
  const scope = { profile, makeSlug: code, organizationId: code, use: "B2B_API" as const, now,
    vehicle: { modelId: model.id, variantId: variant.id, year: 2022, region: "US" }, confirmedEquipmentCodes: ["fixture-equipped"] };
  const findings: UnresolvedDiagnosticFinding[] = [{
    id: "sleep-current-high", provenance: "VERIFIED_TEST",
    measurement: {
      protocolId, conditions: ["vehicle-parked-in-specified-state", "no-test-induced-wakeups", "specified-current-metric-used"],
      readings: [{ id: "post-wait-battery-discharge-current", unit: "mA", value: 20 }, { id: "shutdown-wait-duration", unit: "s", value: 100 }],
    },
  }];
  const lookup = (requestScope = scope) => readReviewedMeasurementLimits(db, familyId, findings, requestScope);
  const covers = { observations: ["My 12-volt battery goes flat after it sits."], architecture: "GASOLINE", requirements: "CONFIRMED", familyId, findings } as const;
  const rank = (bundles: Awaited<ReturnType<typeof lookup>>, limitScope = scope) => rankVehicleInvestigation({
    ...covers, reviewedLimits: { bundles, scope: limitScope },
  }, { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  const before = queries;
  assert.deepEqual(await readReviewedMeasurementLimits(db, familyId, [], scope), []);
  assert.equal(queries, before);
  const limits = await lookup();
  assert.equal(queries - before, 1);
  assert.equal(rank(limits).candidates[0]?.id, "parked-current-high");
  assert.equal(rank(limits, { ...scope, confirmedEquipmentCodes: [] }).status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(await lookup({ ...scope, organizationId: "foreign" }), []);
  assert.deepEqual(await lookup({ ...scope, now: new Date(bundle.review.validUntil) }), []);
  const other = await importReviewedMeasurementLimits(db, {
    ...bundle, source: { ...bundle.source, code: `${code}-other` }, limits: [{ ...bundle.limits[0], value: 50 }],
  }, now);
  assert.equal(rank(await lookup()).status, "INSUFFICIENT_EVIDENCE");
  await db.mechanicKnowledgeSource.update({ where: { id: other.sourceId }, data: { active: false } });
  assert.equal(rank(await lookup()).status, "RANKED");
});

test("chapter replacement requires the active predecessor and rolls back retirement on failure", {
  skip: !process.env.TEST_MECHANIC_KNOWLEDGE_DATABASE_URL,
}, async (t) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.TEST_MECHANIC_KNOWLEDGE_DATABASE_URL! } } });
  const code = `fixture-chapter-${randomUUID()}`;
  t.after(async () => {
    await db.mechanicKnowledgeSource.deleteMany({ where: { code } });
    await db.$disconnect();
  });
  const source = { code, name: "Integration fixture", url: "https://example.invalid/", license: "SYNTHETIC",
    rightsReference: "fixture", approvedUses: ["INTERNAL_KNOWLEDGE_REVIEW"], sourceType: "EDUCATIONAL_CHAPTER" };
  const insert = (revision: string, supersedes: string | null, fail = false) => db.$transaction(async tx => {
    const existing = await checkMechanicSourceRevision(tx, { code, revision }, revision, supersedes);
    if (existing) return existing.active;
    if (fail) throw new Error("Simulated failure after retirement.");
    await tx.mechanicKnowledgeSource.create({ data: { ...source, revision, digest: revision } });
    return true;
  });
  await insert("first", null);
  await assert.rejects(insert("second", "first", true), /Simulated failure/);
  assert.equal(await insert("first", null), true);
  await insert("second", "first");
  assert.equal(await insert("first", null), false);
  await assert.rejects(insert("third", "first"), /no longer active/);
  assert.equal(await db.mechanicKnowledgeSource.count({ where: { code, active: true } }), 1);
});
