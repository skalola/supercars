import assert from "node:assert/strict";
import test from "node:test";
import { lookupNhtsaRecallCampaigns } from "@/lib/vehicles/nhtsa-recalls";
import { readVpicFactoryAttributes } from "@/lib/vehicles/vpic-factory-attributes";
import { mayReturnCommercialEvidence } from "@/modules/automotive-evidence/domain/source";

test("vPIC factory fields preserve unknowns and never imply installed equipment", () => {
  assert.deepEqual(readVpicFactoryAttributes({ EngineModel: " V8-1 ", TransmissionStyle: "Not Applicable", DriveType: "" }), {
    source: "NHTSA_VPIC", engine: "V8-1", transmission: null, drivetrain: null,
  });
});

test("recall adapter captures model campaigns without inferring VIN status or approving rights", async () => {
  const result = await lookupNhtsaRecallCampaigns({ make: "Acura", model: "RDX", year: 2012 }, async (url, options) => {
    assert.equal(new URL(String(url)).searchParams.get("modelYear"), "2012");
    assert.ok(options?.signal);
    return Response.json({ results: [{ NHTSACampaignNumber: "12V176000", Component: "EXAMPLE", ReportReceivedDate: "01/02/2012" }] });
  });
  assert.equal(result.status, "LOOKUP_COMPLETE");
  assert.equal(result.scope, "MODEL_YEAR_MATCH_ONLY");
  assert.ok("campaigns" in result && result.campaigns);
  assert.equal(result.campaigns[0].component, "EXAMPLE");
  assert.equal(mayReturnCommercialEvidence(result.campaigns[0].source), false);
});

test("customer application import preserves validated restrictions and companion metadata", async () => {
  const { validateDatasetImport } = await import("@/modules/demand-recovery/domain/dataset-import");
  const record = { kind: "APPLICATION", externalId: "application-1", productReference: "0001", component: "brake pads",
    make: "Ferrari", model: "458 Italia", evidenceReference: "authorized-reference", requiredEngine: "Demo engine",
    fitmentDecision: "EXCLUDED", companionReference: "0002", companionRelationship: "OPTIONAL", productType: "OEM" };
  const result = validateDatasetImport({ version: "1.0.0", records: [record] });
  assert.equal(result.valid, true);
  if (result.valid) assert.deepEqual(result.source.records[0], record);
});
