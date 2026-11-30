import assert from "node:assert/strict";
import test from "node:test";
import { partsEnquirySchema } from "../modules/demand-recovery/domain/enquiry-contract";
import { validateDatasetImport } from "../modules/demand-recovery/domain/dataset-import";

test("continuations cannot provide a replacement dataset or vehicle", () => {
  const reply = { conversationId: "conversation", replyToRunId: "run", message: "One unit." };
  assert.equal(partsEnquirySchema.safeParse(reply).success, true);
  assert.equal(partsEnquirySchema.safeParse({ ...reply, datasetRevisionId: "other" }).success, false);
  assert.equal(partsEnquirySchema.safeParse({ ...reply, vehicle: { mode: "MODEL", make: "Honda", model: "Civic" } }).success, false);
});

test("dataset validation preserves product identifiers and rejects mismatched or undated inventory", () => {
  const application = { kind: "APPLICATION", externalId: "001", productReference: "00042", component: "engine air filter", make: "Honda", model: "Civic", evidenceReference: "catalog-1" };
  const inventory = { kind: "INVENTORY", externalId: "002", productReference: "00042", availableQuantity: 0, unitsPerPackage: 1, checkedAt: "2026-11-30T12:00:00Z" };
  const validate = (stock: typeof inventory) => validateDatasetImport({ version: "1.0.0", records: [application, stock] });
  const valid = validate(inventory);
  assert.equal(valid.valid, true);
  if (valid.valid) assert.deepEqual(valid.source.records.map((row) => row.productReference), ["00042", "00042"]);
  assert.equal(validate({ ...inventory, productReference: "42" }).valid, false);
  assert.equal(validate({ ...inventory, checkedAt: "yesterday" }).valid, false);
});
