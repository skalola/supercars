import assert from "node:assert/strict";
import test from "node:test";
import { MAKER_SITE_CONFIGS } from "@/lib/maker-sites/config";
import { manufacturerMechanicProfiles, resolveMechanicDeliveryProfile } from "@/lib/mechanic-assistant/profile-registry";
import { MECHANIC_FOUNDATION_SCENARIOS } from "@/modules/benchmarking/domain/mechanic-foundation-fixtures";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { buildMechanicCoverageMatrix, MECHANIC_COVERAGE_SYSTEMS } from "@/modules/mechanic-intelligence/domain/coverage";
import { isMechanicSourceAllowed, rankMechanicSources, type MechanicEvidenceAccess } from "@/modules/mechanic-intelligence/domain/source-access";

const now = new Date("2026-12-01T12:00:00.000Z");
const vehicle = { modelId: "model-1", variantId: "variant-1", region: "US", year: 2022 };
const scope = {
  profile: MECHANIC_GENERAL_PROFILES.PARTS_MAKER, use: "B2B_DISPLAY" as const, organizationId: "org-1",
  makeSlug: "honda", vehicle, now,
};
const source: MechanicEvidenceAccess = {
  evidence: {
    id: "fixture-evidence", sourceName: "Fixture", sourceType: "OEM", sourceUrl: null,
    usageRights: "PERMITTED", verificationStatus: "VERIFIED", capturedAt: now,
  },
  approvedUses: ["B2B_DISPLAY"], access: { kind: "ORGANIZATION", organizationId: "org-1" },
  makeSlugs: ["honda"], modelIds: ["model-1"], marketCodes: ["US"], variantIds: ["variant-1"],
  years: { from: 2021, to: 2023 }, validUntil: null,
};

test("each enabled manufacturer host resolves a make-scoped profile and conservative system coverage", () => {
  const makes = MAKER_SITE_CONFIGS.filter(({ enabled }) => enabled);
  assert.equal(manufacturerMechanicProfiles.length, makes.length);
  assert.equal(new Set(manufacturerMechanicProfiles.map(({ id }) => id)).size, makes.length);
  for (const make of makes) {
    assert.equal(resolveMechanicDeliveryProfile({ surface: "MANUFACTURER", hostname: make.hostname })?.id, `manufacturer:${make.slug}`);
  }
  assert.equal(resolveMechanicDeliveryProfile({ surface: "MANUFACTURER", hostname: "mercedes.localhost" })?.makeSlug, "mercedes-benz");
  assert.equal(resolveMechanicDeliveryProfile({ surface: "MANUFACTURER", hostname: "unregistered.supercardash.com" }), null);
  assert.equal(resolveMechanicDeliveryProfile({ surface: "DEVELOPER", workflow: "SERVICE_SHOP" })?.id, "service-shop");
  for (const row of buildMechanicCoverageMatrix(makes)) {
    assert.equal(row.systems.length, MECHANIC_COVERAGE_SYSTEMS.length);
    assert.ok(row.systems.every(({ diagnosticCoverage }) => diagnosticCoverage === "NOT_VALIDATED"));
  }
});

test("ranking excludes sources outside tenant, channel, release rights, vehicle scope, or review status", () => {
  assert.equal(isMechanicSourceAllowed(source, scope), true);
  for (const blocked of [
    { ...scope, organizationId: "other-organization" },
    { ...scope, use: "B2B_API" as const },
    { ...scope, use: "TRAINING" as const },
    { ...scope, makeSlug: "ford" },
    { ...scope, vehicle: { ...vehicle, region: "DE" } },
    { ...scope, vehicle: { ...vehicle, modelId: "different-model" } },
    { ...scope, vehicle: { ...vehicle, variantId: null } },
    { ...scope, vehicle: { ...vehicle, year: 2024 } },
    { ...scope, vehicle: null },
  ]) assert.equal(isMechanicSourceAllowed(source, blocked), false);
  assert.equal(isMechanicSourceAllowed({ ...source, validUntil: now }, scope), false);
  assert.equal(isMechanicSourceAllowed({ ...source, evidence: { ...source.evidence, usageRights: "UNKNOWN" } }, scope), false);
  assert.equal(isMechanicSourceAllowed({ ...source, evidence: { ...source.evidence, verificationStatus: "NEEDS_REVIEW" } }, scope), false);

  const ford = resolveMechanicDeliveryProfile({ surface: "MANUFACTURER", hostname: "ford.supercardash.com" })!;
  const publicSource: MechanicEvidenceAccess = {
    ...source, approvedUses: ["MANUFACTURER_DISPLAY"], access: { kind: "PUBLIC" }, makeSlugs: null,
  };
  assert.equal(isMechanicSourceAllowed(publicSource, { ...scope, profile: ford, use: "MANUFACTURER_DISPLAY", organizationId: null }), false);
});

test("audience priorities rank eligible evidence while review quality takes precedence", () => {
  const oem = { ...source, approvedUses: ["CONSUMER_DISPLAY", "MANUFACTURER_DISPLAY"] as const, access: { kind: "PUBLIC" } as const };
  const recall = { ...oem, evidence: { ...oem.evidence, sourceType: "REGULATORY" as const, id: "recall" } };
  const consumer = { ...scope, profile: MECHANIC_GENERAL_PROFILES.CONSUMER, use: "CONSUMER_DISPLAY" as const };
  const manufacturer = { ...scope, profile: resolveMechanicDeliveryProfile({ surface: "MANUFACTURER", hostname: "honda.supercardash.com" })!,
    use: "MANUFACTURER_DISPLAY" as const };
  assert.deepEqual(rankMechanicSources([oem, recall], consumer), [recall, oem]);
  assert.deepEqual(rankMechanicSources([oem, recall], manufacturer), [oem, recall]);
  const reviewed = { ...oem, evidence: { ...oem.evidence, verificationStatus: "REVIEWED" as const } };
  assert.deepEqual(rankMechanicSources([reviewed, recall], manufacturer), [recall, reviewed]);
});

test("synthetic cases span makes, powertrains, positive targets, and unknowns without entering commercial fixtures", async () => {
  const { hasCommercialBenchmarkGate } = await import("@/modules/intelligence-orchestration/domain/benchmark-gate");
  assert.ok(MECHANIC_FOUNDATION_SCENARIOS.every((scenario) => scenario.fixtureLicense === "SYNTHETIC"));
  assert.ok(new Set(MECHANIC_FOUNDATION_SCENARIOS.map(({ input }) => input.makeSlug)).size > 4);
  assert.deepEqual([...new Set(MECHANIC_FOUNDATION_SCENARIOS.map(({ input }) => input.powertrain))].sort(),
    ["DIESEL", "EV", "HYBRID", "ICE", "UNKNOWN"]);
  assert.ok(MECHANIC_FOUNDATION_SCENARIOS.some(({ expected }) => expected.disposition === "ACTION"));
  assert.ok(MECHANIC_FOUNDATION_SCENARIOS.some(({ expected }) => expected.disposition === "ABSTAIN"));
  assert.equal(hasCommercialBenchmarkGate("MECHANIC"), false);
});
