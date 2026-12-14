import assert from "node:assert/strict";
import test from "node:test";
import { bindFastenerConfiguration } from "../modules/mechanic-intelligence/domain/fastener-configuration";
import { importConfiguration, reviseConfiguration } from "../scripts/vehicle-configuration/configuration.mjs";

const initial = importConfiguration({ vehicle: { id: "fixture-car", modelId: "fixture-model", year: 2020, engine: "factory-engine" }, profile: undefined });
const journal = reviseConfiguration(initial, {
  expectedRevision: 1,
  change: {
    kind: "RECORD_INSTALLATION", evidenceId: "installation-review", id: "current-install",
    slot: "front.left", effectiveAt: "2026-01-01", componentTypeId: "caliper-assembly", part: { catalogId: "reviewed-part" },
  },
});
const identity = { vehicleId: "fixture-car", modelId: "fixture-model", makeId: "fixture-make", year: 2020, reviewed: true, evidenceId: "vehicle-identity" };
const target = { componentId: "caliper-assembly", slot: "front.left", fastenerId: "upper-bracket" };
const reviewed = {
  ...target, vehicleId: identity.vehicleId, vehicleRevision: 2, installationId: "current-install",
  installedPartId: "reviewed-part", configuration: "MODIFIED" as const, fastenerCondition: "NEW" as const, reviewed: true,
  installationEvidenceId: "installation-review", evidenceId: "fastener-review",
};

const bind = (patch: Partial<Parameters<typeof bindFastenerConfiguration>[0]> = {}) =>
  bindFastenerConfiguration({ journal, expectedRevision: 2, identity, target, reviews: [reviewed], ...patch });

test("binds an exact reviewed component and fastener without inheriting factory equipment", () => {
  const result = bind({ reviews: [{ ...reviewed, brakePackageId: "installed-brakes" }] });
  assert.equal(result.status, "BOUND");
  assert.equal(result.question.vehicle.revision, 2);
  assert.equal(result.question.vehicle.engineId, undefined);
  assert.equal(result.question.vehicle.brakePackageId, "installed-brakes");
  assert.deepEqual(result.question.installed, {
    verified: true, vehicleRevision: 2, componentId: "caliper-assembly", componentPosition: "front.left",
    fastenerId: "upper-bracket", installedPartId: "reviewed-part", configuration: "MODIFIED", fastenerCondition: "NEW",
  });
  assert.deepEqual(result.evidenceIds, ["vehicle-identity", "installation-review", "fastener-review"]);
});

test("rejects stale snapshots and mismatched or unreviewed identity", () => {
  assert.deepEqual(bind({ expectedRevision: 1 }), { status: "WITHHELD", reason: "CONFIGURATION_REVISION_MISMATCH" });
  for (const mismatch of [{ reviewed: false }, { vehicleId: "other-car" }, { modelId: "similar-model" }, { year: 2021 }, { makeId: "" }]) {
    assert.deepEqual(bind({ identity: { ...identity, ...mismatch } }), { status: "WITHHELD", reason: "IDENTITY_UNSUPPORTED" });
  }
});

test("disputing an installation blocks the binding even after rolling back to its earlier revision", () => {
  const disputed = reviseConfiguration(journal, { expectedRevision: 2,
    change: { kind: "DISPUTE", targetId: "current-install", evidenceId: "dispute-review" } });
  const rolled = reviseConfiguration(disputed, { expectedRevision: 3,
    change: { kind: "ROLLBACK", revision: 2, evidenceId: "rollback-review" } });
  for (const [snapshot, revision] of [[disputed, 3], [rolled, 4]] as const) {
    assert.deepEqual(bind({ journal: snapshot, expectedRevision: revision, reviews: [{ ...reviewed, vehicleRevision: revision }] }),
      { status: "WITHHELD", reason: "INSTALLED_COMPONENT_UNCONFIRMED" });
  }
});

test("a replacement requires new reviewed fastener evidence tied to the current part and revision", () => {
  const replacement = reviseConfiguration(journal, { expectedRevision: 2, change: {
    kind: "REPLACE", targetId: "current-install", id: "replacement", slot: "front.left", effectiveAt: "2026-02-01",
    evidenceId: "replacement-review", part: { catalogId: "replacement-part" },
  } });
  assert.deepEqual(bind({ journal: replacement, expectedRevision: 3, reviews: [{ ...reviewed, vehicleRevision: 3 }] }),
    { status: "WITHHELD", reason: "FASTENER_EVIDENCE_UNCONFIRMED" });
  for (const reviews of [[reviewed, { ...reviewed, evidenceId: "second-review" }], [{ ...reviewed, vehicleRevision: 1 }],
    [{ ...reviewed, fastenerId: "lower-bracket" }], [{ ...reviewed, installationEvidenceId: "old-review" }]]) {
    assert.deepEqual(bind({ reviews }), { status: "WITHHELD", reason: "FASTENER_EVIDENCE_UNCONFIRMED" });
  }
});
