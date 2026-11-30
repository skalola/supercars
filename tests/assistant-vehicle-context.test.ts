import assert from "node:assert/strict";
import test from "node:test";
import { inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";
import { applyExplicitClarification, enquiryVehiclesConflict } from "@/modules/demand-recovery/domain/enquiry-context";
import { partsEnquirySchema } from "@/modules/demand-recovery/domain/enquiry-contract";

const civic = { mode: "MODEL", make: "Honda", model: "Civic", year: 2020 } as const;
const application = { kind: "APPLICATION", productReference: "QA-1", component: "gearbox", make: "Honda", model: "Civic",
  yearStart: 2020, yearEnd: 2020, evidenceReference: "gearbox-fitment", requiredConfiguration: "6-speed manual transmission" };
const check = { task: "CHECK_FITMENT", productReference: "QA-1", vehicle: civic, records: [application] } as const;

test("a selected trim applies only when it exactly satisfies the reviewed application", () => {
  const trimApplication = { ...application, requiredConfiguration: "Type R" };
  const confirmed = inspectPartsDataset({ ...check, records: [trimApplication], vehicle: { ...civic, vehicleVariant: "Type R" } });
  assert.equal(confirmed.qualification.fitmentSupported, true);
  const unrelated = inspectPartsDataset({ ...check, vehicle: { ...civic, vehicleVariant: "Type R" } });
  assert.equal(unrelated.qualification.fitmentSupported, false);
  assert.equal(unrelated.cases[0].status, "NEEDS_CLARIFICATION");
});

test("a transmission clarification reaches fitment and an unknown transmission remains unresolved", () => {
  const first = inspectPartsDataset(check);
  assert.equal(first.cases[0].status, "NEEDS_CLARIFICATION");
  const confirmed = applyExplicitClarification(application.requiredConfiguration, first, [application]);
  assert.equal(inspectPartsDataset({ ...check, configuration: confirmed.currentConfiguration }).qualification.fitmentSupported, true);
  assert.deepEqual(applyExplicitClarification("Not sure", first, [application]), {});
});

test("partial context survives and explicit vehicle conflicts are distinct from missing attributes", () => {
  assert.equal(enquiryVehiclesConflict(civic, { ...civic, year: undefined }), false);
  assert.equal(enquiryVehiclesConflict(civic, { ...civic, year: 2021 }), true);
  assert.equal(enquiryVehiclesConflict(civic, { ...civic, model: "Accord" }), true);
  assert.equal(partsEnquirySchema.safeParse({ datasetRevisionId: "qa", message: "See application", vehicle: { ...civic, year: undefined, variant: "Type R" } }).success, true);
  assert.equal(partsEnquirySchema.safeParse({ datasetRevisionId: "qa", message: "See application", vehicle: { ...civic, vin: "19UNC1B07HY000821" } }).success, false);
});
