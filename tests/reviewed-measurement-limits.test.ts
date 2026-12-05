import assert from "node:assert/strict";
import test from "node:test";
import { rankVehicleInvestigation } from "@/modules/intelligence-orchestration/application/rank-vehicle-investigation";
import { MECHANIC_GENERAL_PROFILES, createManufacturerMechanicProfile } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { reviewedMeasurementLimitBundleSchema } from "@/modules/mechanic-intelligence/domain/reviewed-measurement-limits";
import { mergeMeasurementLimitSignoff, prepareMeasurementLimitReview } from "@/modules/mechanic-intelligence/application/measurement-limit-review";

const familyId = "overnight-battery-discharge";
const protocolId = "fixture-key-off";
const rawBundle = {
  source: {
    code: "fixture-source", name: "Synthetic catalogue", revision: "1",
    url: "https://example.invalid/fixture", sourceType: "OEM",
    license: "Synthetic", rightsReference: "Fixture only", organizationId: "shop-a", approvedUses: ["B2B_API"],
  },
  review: {
    author: "Fixture author", reviewer: "Fixture reviewer", reviewReference: "Fixture approval",
    reviewedAt: "2026-11-01T00:00:00Z", validUntil: "2026-12-15T00:00:00Z",
  },
  limits: [
    { readingId: "post-wait-battery-discharge-current", value: 10, unit: "mA" },
    { readingId: "shutdown-wait-duration", value: 100, unit: "s" },
  ].map((limit) => ({
    ...limit, familyId, protocolId, makeSlug: "fixture-make", modelId: "fixture-model", variantId: "fixture-variant",
    year: 2022, marketCode: "US", equipmentCodes: ["fixture-battery"], evidenceLocator: "Fixture chapter",
  })),
};
const bundle = reviewedMeasurementLimitBundleSchema.parse(rawBundle);
const scope = {
  makeSlug: "fixture-make", organizationId: "shop-a", use: "B2B_API",
  vehicle: { modelId: "fixture-model", variantId: "fixture-variant", year: 2022, region: "US" },
  confirmedEquipmentCodes: ["fixture-battery"], now: new Date("2026-12-03T00:00:00Z"),
} as const;
const context = { profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;
const input = {
  familyId, observations: ["My 12-volt battery goes flat after it sits."], requirements: "CONFIRMED", architecture: "GASOLINE",
  findings: [{
    id: "sleep-current-high", provenance: "VERIFIED_TEST",
    measurement: {
      protocolId, conditions: ["vehicle-parked-in-specified-state", "no-test-induced-wakeups", "specified-current-metric-used"],
      readings: [
        { id: "post-wait-battery-discharge-current", value: 20, unit: "mA", limit: 999, limitReference: "untrusted" },
        { id: "shutdown-wait-duration", value: 100, unit: "s" },
      ],
    },
  }],
  reviewedLimits: { scope, bundles: [bundle] },
} as const;

test("the existing investigation ranker resolves reviewed limits instead of supplied thresholds", () => {
  const result = rankVehicleInvestigation(input, context);
  assert.equal(result.status, "RANKED");
  assert.equal(result.candidates[0]?.id, "parked-current-high");
  const wrongProtocol = { ...input.findings[0], measurement: { ...input.findings[0].measurement, protocolId: "other-protocol" } };
  assert.equal(rankVehicleInvestigation({ ...input, findings: [wrongProtocol] }, context).status, "INSUFFICIENT_EVIDENCE");
  const duplicate = { ...input.findings[0], measurement: {
    ...input.findings[0].measurement,
    readings: [...input.findings[0].measurement.readings, { ...input.findings[0].measurement.readings[0], unit: "A" }],
  } };
  assert.equal(rankVehicleInvestigation({ ...input, findings: [duplicate] }, context).status, "INSUFFICIENT_EVIDENCE");
  assert.equal(rankVehicleInvestigation({ ...input, observations: ["There are flames coming from under the hood."] }, context).status, "SAFETY_FIRST");
});

test("limits require exact configuration, confirmed equipment, current review and channel authority", () => {
  for (const scoped of [
    { ...scope, vehicle: { ...scope.vehicle, variantId: null } },
    { ...scope, vehicle: { ...scope.vehicle, modelId: "other-model" } },
    { ...scope, vehicle: { ...scope.vehicle, region: "CA" } },
    { ...scope, vehicle: { ...scope.vehicle, year: 2023 } },
    { ...scope, makeSlug: "other-make" },
    { ...scope, confirmedEquipmentCodes: [] },
    { ...scope, organizationId: "shop-b" },
    { ...scope, use: "B2B_DISPLAY" as const },
    { ...scope, now: new Date("2026-10-31") },
    { ...scope, now: new Date(bundle.review.validUntil) },
  ]) {
    assert.equal(rankVehicleInvestigation({ ...input, reviewedLimits: { scope: scoped, bundles: [bundle] } }, context).status, "INSUFFICIENT_EVIDENCE");
  }
  assert.equal(rankVehicleInvestigation(input, { ...context, profile: createManufacturerMechanicProfile({ slug: "other-make", displayName: "Fixture" }) }).status, "INSUFFICIENT_EVIDENCE");
});

test("conflicting authorized limits withhold evidence while identical values agree", () => {
  const second = (value: number) => reviewedMeasurementLimitBundleSchema.parse({
    ...rawBundle, source: { ...rawBundle.source, code: "other-fixture" },
    limits: [{ ...rawBundle.limits[0], value }],
  });
  for (const [value, expected] of [[10, "RANKED"], [30, "INSUFFICIENT_EVIDENCE"]] as const) {
    const result = rankVehicleInvestigation({ ...input, reviewedLimits: { scope, bundles: [bundle, second(value)] } }, context);
    assert.equal(result.status, expected);
    if (result.status === "INSUFFICIENT_EVIDENCE") assert.deepEqual(result.withheldFindingIds, ["sleep-current-high"]);
  }
});

test("the offline bundle validates test quantities and independent review", () => {
  assert.equal(reviewedMeasurementLimitBundleSchema.safeParse({
    ...rawBundle, review: { ...rawBundle.review, reviewer: rawBundle.review.author },
  }).success, false);
  assert.equal(reviewedMeasurementLimitBundleSchema.safeParse({
    ...rawBundle, limits: [{ ...rawBundle.limits[0], unit: "A" }],
  }).success, false);
  assert.equal(reviewedMeasurementLimitBundleSchema.safeParse({
    ...rawBundle, limits: [rawBundle.limits[0], rawBundle.limits[0]],
  }).success, false);
});

test("the sign-off binds both the reviewed limits and applicable catalog prerequisites", () => {
  const { review: { author, ...signoff }, ...data } = rawBundle;
  const draft = { ...data, author };
  const raw = JSON.stringify(draft);
  const { packet, template } = prepareMeasurementLimitReview(raw);
  assert.equal(packet.packetSha256, template.packetSha256);
  assert.ok(packet.requirements[0].findings.some(({ prerequisiteMinimums }) =>
    prerequisiteMinimums?.some(({ id }) => id === "shutdown-wait-duration")));
  assert.throws(() => mergeMeasurementLimitSignoff(raw, JSON.stringify(template)));
  const signed = JSON.stringify({ ...signoff, packetSha256: packet.packetSha256 });
  assert.deepEqual(mergeMeasurementLimitSignoff(raw, signed), bundle);
  assert.throws(() => mergeMeasurementLimitSignoff(raw, JSON.stringify({ ...signoff, reviewer: author, packetSha256: packet.packetSha256 })));
  for (const edited of [
    { ...draft, source: { ...draft.source, approvedUses: ["CONSUMER_DISPLAY"] } },
    { ...draft, limits: [{ ...draft.limits[0], value: 50 }, draft.limits[1]] },
    { ...draft, limits: [{ ...draft.limits[0], marketCode: "CA" }, draft.limits[1]] },
    { ...draft, limits: [{ ...draft.limits[0], protocolId: "revised-protocol" }, draft.limits[1]] },
  ]) {
    assert.throws(() => mergeMeasurementLimitSignoff(JSON.stringify(edited), signed), /current measurement-limit review packet/);
  }
});
