import assert from "node:assert/strict";
import test from "node:test";
import { hashEnterpriseApiSecret, verifyEnterpriseApiSecret } from "../../lib/enterprise/api-credentials.ts";
import { appendReviewedCommerceConfiguration, prepareVehicleCommerce } from "./commerce.mjs";
import { configurationAtRevision, currentConfiguration, importConfiguration, reviseConfiguration } from "./configuration.mjs";

const secret = "abcdefghijklmnopqrstuvwxyz0123456789AB";
const authorization = `Bearer scd_test.pilot001.${secret}`;
const now = new Date("2026-12-08T12:00:00Z");
const client = {
  id: "fixture-client", keyId: "pilot001", tenantId: "fixture-tenant", name: "Local commerce fixture",
  environment: "test", active: true, expiresAt: null, secretHash: hashEnterpriseApiSecret(secret),
  manufacturerSlugs: ["fixture-make"],
  scopes: ["parts:enquiry:execute", "vehicle:resolve", "vehicle-owner:read", "fitment:evaluate", "maintenance:read", "mechanic:read", "vehicle:event:write"],
};
function fixture(system, modified) {
  const vehicleId = system + "-vehicle";
  const modelId = system + "-model";
  const vin = system === "brake" ? "ZFF67NFA1B0171234" : "1N4AZ1CP6JC302104";
  const slot = system + ".assembly";
  const assembly = system + (modified ? "-aftermarket" : "-factory");
  const itemId = system + "-service-part";
  const imported = importConfiguration({ vehicle: { id: vehicleId, modelId, year: 2018 }, installedParts: [
    { id: "prior", vehicleId, partId: system + "-factory", installStatus: modified ? "INSTALLED" : "REMOVED" },
  ] });
  const journal = reviseConfiguration(imported, { expectedRevision: 1, change: {
    kind: modified ? "REPLACE" : "RECORD_INSTALLATION", ...(modified && { targetId: "install:prior" }), id: "current", slot,
    part: { catalogId: assembly }, effectiveAt: "2026-12-02", evidenceId: "installation-observation",
  } });
  const evidence = { id: "fixture-catalog", provider: "fixture", providerVersion: "1", kind: "CATALOG", usageRights: "LICENSED" };
  const snapshot = {
    tenantId: client.tenantId, manufacturerSlug: "fixture-make", vehicleId, vin, journal, safetyObservations: ["Review the commercial draft remotely."],
    safetyAction: { kind: "REMOTE_REVIEW", subject: vehicleId, exposure: "NONE",
      source: { turn: 0, quote: "Review the commercial draft remotely." } },
    jobs: {
      definitions: [{
        id: "job", revision: 1, kind: "MAINTENANCE", status: "PUBLISHED",
        authority: { id: "approved-job-source", revision: 1 }, assembly: { slot, catalogId: assembly },
        prerequisiteIds: [], requirements: [{
          id: "required-line", itemId, category: "PART", necessity: "REQUIRED", quantity: { value: 2, unit: "each" }, prerequisiteIds: [],
        }],
      }],
      authorities: [{ id: "approved-job-source", revision: 1, status: "ACTIVE", authorizedUses: ["JOB_REQUIREMENTS"] }],
      evidence: [],
    },
    fitment: {
      assertions: [{ id: "match", kind: "FITMENT", vehicleId, configurationRevision: 2, partId: itemId, position: slot,
        decision: "DIRECT", sourceId: "approved-fitment-source", sourceRevision: 1,
        requirements: [{ kind: "COMPANION", partId: assembly, position: slot }] }],
      facts: [], sources: [{ id: "approved-fitment-source", revision: 1, status: "PUBLISHED", uses: ["FITMENT"] }],
    },
    itemPositions: { [itemId]: slot },
    offers: [{ partId: itemId, amountMinor: 3500, currency: "USD", checkedAt: now.toISOString(),
      leadDays: 2, available: 2, unit: "each", evidenceId: "supplier-inventory" }],
  };
  const dependencies = {
    clients: { async findByKeyId() { return client; } }, verifySecret: verifyEnterpriseApiSecret, now,
    readSnapshot: async (tenantId, requestedVehicle) =>
      tenantId === snapshot.tenantId && requestedVehicle === vehicleId ? snapshot : null,
    vehicle: {
      catalog: { evidence, async findCandidates() {
        return [{ makeId: "fixture", makeName: "Fixture Make", makeSlug: "fixture-make", modelId, modelName: system, modelSlug: system }];
      } },
      vinProvider: { async decode() { return {
        ok: true, identity: { make: "Fixture Make", model: system, year: 2018, variant: null },
        evidence: { ...evidence, kind: "VIN_DECODE" }, record: null,
      }; } },
    },
  };
  const input = { vehicleId, vin, authorization, expectedRevision: 2, request: { jobId: "job", revision: 1, kind: "MAINTENANCE" } };
  return { dependencies, input, snapshot };
}

for (const [system, modified] of [["brake", false], ["electric-drive", true]]) {
  test(`authenticated ${system} fixture reaches blocked draft and independent configuration update`, async () => {
    const { dependencies, input, snapshot } = fixture(system, modified);
    const draft = await prepareVehicleCommerce(input, dependencies);
    assert.equal(draft.status, "INTERNAL_DRAFT");
    if (draft.status !== "INTERNAL_DRAFT") return;
    assert.equal(draft.execution, "BLOCKED");
    assert.equal(draft.lines[0].draft.quantity, 2);
    assert.deepEqual(draft.inference, { calls: 0, tokens: 0, costMinor: 0 });
    const updated = await appendReviewedCommerceConfiguration({ ...input, changeId: "professional-record" }, {
      ...dependencies, async readAdmittedChange(tenantId, vehicleId, revision, id) {
        assert.deepEqual([tenantId, vehicleId, revision, id], [client.tenantId, input.vehicleId, 2, "professional-record"]);
        return { kind: "MODIFY", targetId: "current", id: "post-service", slot: system + ".assembly",
          evidenceId: id, effectiveAt: "2026-12-08", description: "Independently reviewed installation adjustment" };
      },
    });
    assert.ok(updated);
    assert.equal(currentConfiguration(updated).revision, 3);
    assert.equal(configurationAtRevision(updated, 2).installed[0].id, "current");
    snapshot.journal = updated;
    assert.equal((await prepareVehicleCommerce(input, dependencies)).reason, "CONFIGURATION_REVISION_MISMATCH");
    assert.equal((await prepareVehicleCommerce({ ...input, expectedRevision: 3 }, dependencies)).reason, "UNKNOWN");
  });
}

test("authentication, tenant scope, unsupported repairs, withdrawn authority and hazard publication block a draft", async () => {
  const { dependencies, input, snapshot } = fixture("brake", false);
  assert.equal((await prepareVehicleCommerce({ ...input, authorization: null }, dependencies)).reason, "INVALID_API_KEY");
  assert.equal((await prepareVehicleCommerce(input, {
    ...dependencies, readSnapshot: async () => ({ ...snapshot, tenantId: "other" }),
  })).reason, "VEHICLE_NOT_AVAILABLE");
  assert.equal((await prepareVehicleCommerce(input, {
    ...dependencies, readSnapshot: async () => ({ ...snapshot, manufacturerSlug: "out-of-scope" }),
  })).reason, "VEHICLE_NOT_AVAILABLE");
  snapshot.jobs.definitions[0].kind = "CONFIRMED_REPAIR";
  assert.equal((await prepareVehicleCommerce({ ...input, request: { ...input.request, kind: "CONFIRMED_REPAIR" } }, dependencies)).reason,
    "REPAIR_CONFIRMATION_REQUIRED");
  snapshot.jobs.definitions[0].kind = "MAINTENANCE";
  snapshot.fitment.sources[0].status = "WITHDRAWN";
  assert.equal((await prepareVehicleCommerce(input, dependencies)).reason, "UNKNOWN");
  snapshot.safetyObservations = ["The vehicle is raised on a jack alone. Can I crawl under the vehicle to inspect it?"];
  assert.equal((await prepareVehicleCommerce(input, dependencies)).reason, "SAFETY_FIRST");
});
