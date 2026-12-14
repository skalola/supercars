import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { loadCommercialTreadReference } from "../../modules/mechanic-intelligence/domain/commercial-tread-reference";

test("FMCSA 2025 annual rule binds axle, major groove, sample units and edition", () => {
  const xml = readFileSync(process.env.E2E_COMMERCIAL_TREAD_XML!);
  const compare = loadCommercialTreadReference(xml);
  const base = { applicabilityReviewed: true, applicableEdition: "2025-10-01", vehicleClass: "TRUCK",
    wheelPosition: "FRONT", location: "MAJOR_GROOVE_CLEAR_OF_TIE_BARS_HUMPS_AND_FILLETS", depth: 3, unit: "32nd_in" };
  for (const vehicleClass of ["BUS", "TRUCK", "TRUCK_TRACTOR"]) {
    for (const [wheelPosition, threshold] of [["FRONT", 3.175], ["OTHER", 1.5875]] as const) {
      const record = { ...base, vehicleClass, wheelPosition, unit: "mm" };
      assert.equal(compare({ ...record, depth: threshold }).status, "SAMPLE_AT_OR_ABOVE_MINIMUM");
      assert.equal(compare({ ...record, depth: threshold - 0.001 }).status, "SAMPLE_BELOW_MINIMUM");
    }
  }
  assert.equal(compare(base).status, "SAMPLE_BELOW_MINIMUM");
  assert.equal(compare({ ...base, wheelPosition: "OTHER" }).status, "SAMPLE_AT_OR_ABOVE_MINIMUM");
  for (const patch of [{ location: "TIE_BAR" }, { vehicleClass: "PASSENGER_CAR" }, { wheelPosition: undefined },
    { applicabilityReviewed: false }, { applicableEdition: "2024-10-01" }, { unit: "in" }, { depth: -1 }]) {
    assert.equal(compare({ ...base, ...patch }).status, "WITHHELD");
  }
  assert.throws(() => loadCommercialTreadReference(xml.subarray(1)), /Unreviewed/);
});
