import assert from "node:assert/strict";
import test from "node:test";
import { createBoundedVinProviderCache } from "../modules/vehicle-resolution/application/cached-vin-provider";
import { resolveVehicle } from "../modules/vehicle-resolution/application/resolve-vehicle";
import type {
  VehicleCatalogResolver,
  VinIdentityProvider,
} from "../modules/vehicle-resolution/domain/contracts";

const catalogEvidence = {
  id: "catalog-v1",
  provider: "Synthetic catalog",
  providerVersion: "1",
  kind: "CATALOG" as const,
  usageRights: "PERMITTED_PUBLIC" as const,
};

function catalog(models: string[]): VehicleCatalogResolver {
  return {
    evidence: catalogEvidence,
    async findCandidates() {
      return models.map((model, index) => ({
        makeId: "make-1",
        makeName: "Example Motors",
        makeSlug: "example-motors",
        modelId: `model-${index}`,
        modelName: model,
        modelSlug: model.toLowerCase().replaceAll(" ", "-"),
      }));
    },
  };
}

const vinProvider: VinIdentityProvider<{ publicField: string }> = {
  async decode() {
    return {
      ok: true,
      identity: { make: "Example Motors", model: "Apex", year: 2025, variant: null },
      record: { publicField: "provider-data" },
      evidence: {
        id: "provider-v1",
        provider: "Synthetic provider",
        providerVersion: "1",
        kind: "VIN_DECODE",
        usageRights: "PERMITTED_PUBLIC",
      },
    };
  },
};

test("model and VIN inputs resolve through the same evidence-backed contract", async () => {
  const model = await resolveVehicle({
    request: { mode: "MODEL", make: "Example Motors", model: "Apex", year: 2025 },
    catalog: catalog(["Apex"]),
  });
  const vin = await resolveVehicle({
    request: { mode: "VIN", vin: "1M8GDM9AXKP042788" },
    catalog: catalog(["Apex"]),
    vinProvider,
  });

  assert.equal(model.resolution.status, "RESOLVED");
  assert.equal(vin.resolution.status, "RESOLVED");
  assert.equal(model.resolution.candidate?.modelId, vin.resolution.candidate?.modelId);
  assert.deepEqual(vin.resolution.evidence.map((item) => item.kind), ["VIN_DECODE", "CATALOG"]);
  assert.deepEqual(vin.providerRecord, { publicField: "provider-data" });
  assert.deepEqual(vin.resolution.unresolvedAttributes, ["variant"]);
});

test("multiple equally strong catalog matches remain ambiguous", async () => {
  const resolved = await resolveVehicle({
    request: { mode: "MODEL", make: "Example Motors", model: "Apex" },
    catalog: catalog(["Apex Coupe", "Apex Spider"]),
  });
  assert.equal(resolved.resolution.status, "AMBIGUOUS");
  assert.equal(resolved.resolution.candidate, null);
  assert.equal(resolved.resolution.candidates.length, 2);
});

test("unsupported and invalid inputs abstain without inventing a candidate", async () => {
  const unsupported = await resolveVehicle({
    request: { mode: "MODEL", make: "Example Motors", model: "Unknown" },
    catalog: catalog([]),
  });
  const invalidVin = await resolveVehicle({
    request: { mode: "VIN", vin: "bad-vin" },
    catalog: catalog([]),
    vinProvider,
  });
  assert.equal(unsupported.resolution.status, "UNSUPPORTED");
  assert.equal(invalidVin.resolution.status, "INSUFFICIENT_DATA");
  assert.equal(invalidVin.resolution.candidate, null);
});

test("bounded VIN cache deduplicates requests, expires entries, and does not cache outages", async () => {
  let now = 1_000;
  let calls = 0;
  const provider: VinIdentityProvider<{ call: number }> = {
    async decode() {
      calls += 1;
      if (calls === 3) return { ok: false, reason: "UNAVAILABLE" };
      return {
        ok: true,
        identity: { make: "Example Motors", model: "Apex", year: 2025, variant: null },
        record: { call: calls },
        evidence: { ...catalogEvidence, kind: "VIN_DECODE" },
      };
    },
  };
  const cached = createBoundedVinProviderCache({ provider, ttlMs: 100, maxEntries: 1, now: () => now });
  const vin = "1M8GDM9AXKP042788";
  const [first, concurrent] = await Promise.all([cached.decode(vin), cached.decode(vin)]);
  assert.deepEqual(first, concurrent);
  assert.equal(calls, 1);
  await cached.decode(vin);
  assert.equal(calls, 1);
  now += 101;
  await cached.decode(vin);
  assert.equal(calls, 2);
  now += 101;
  await cached.decode(vin);
  await cached.decode(vin);
  assert.equal(calls, 4);
});
