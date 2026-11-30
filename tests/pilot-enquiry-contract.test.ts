import assert from "node:assert/strict";
import test from "node:test";
import { partsEnquirySchema } from "../modules/demand-recovery/domain/enquiry-contract";
import { validateDatasetImport } from "../modules/demand-recovery/domain/dataset-import";
import { mapDatasetCsv, readDatasetCsv } from "../modules/demand-recovery/domain/dataset-csv";
import { applyExplicitClarification, inferEnquiryVehicle } from "../modules/demand-recovery/domain/enquiry-context";
import { followUpFromSnapshot, inspectPartsDataset } from "../modules/demand-recovery/domain/assistant-inspection";
import { explicitProductConfiguration, explicitStockQuantity, routeAdviserEnquiry } from "../modules/demand-recovery/domain/adviser-intent";
import { createAdviserReply } from "../modules/demand-recovery/domain/adviser-reply";

test("adviser routing preserves exact SKU strings and keeps a bare reference ambiguous", () => {
  const records = [{ kind: "INVENTORY", productReference: "00042" }, { kind: "APPLICATION", productReference: "P-10", requiredConfiguration: "factory airbox" }];
  assert.deepEqual(routeAdviserEnquiry("Do you have two of 00042?", records), { task: "CHECK_STOCK", productReference: "00042" });
  assert.equal(explicitStockQuantity("Do you have two of 00042?", "00042"), 2);
  assert.deepEqual(routeAdviserEnquiry("00042", records), { task: "CLARIFY_INTENT", productReference: "00042" });
  assert.deepEqual(routeAdviserEnquiry("Does P-10 fit, and is it in stock?", records), { task: "CHECK_FITMENT", productReference: "P-10" });
  assert.equal(routeAdviserEnquiry("Stock for P-100?", records).task, "FIND_PART");
  assert.equal(explicitProductConfiguration("Does it fit with the factory airbox?", records, "P-10"), "factory airbox");
  assert.equal(explicitProductConfiguration("Does it fit without the factory airbox?", records, "P-10"), undefined);
});

test("stock-only data validates and stale stock is excluded from customer-ready claims", () => {
  const inventory = { kind: "INVENTORY", externalId: "0001", productReference: "00042", availableQuantity: 4, unitsPerPackage: 2, checkedAt: "2026-11-29T12:00:00Z", unitPriceMinor: 1200, currency: "USD" };
  assert.equal(validateDatasetImport({ version: "1.0.0", records: [inventory] }).valid, true);
  const reply = createAdviserReply({ decisionState: "INVENTORY_REFRESH_REQUIRED", task: "CHECK_STOCK", productReference: "00042", questions: [], qualification: { stock: inventory } }, false, new Date("2026-12-01"));
  assert.equal(reply.action, "Copy handoff");
  assert.match(reply.text, /still need to confirm current stock and pricing/);
  assert.doesNotMatch(reply.text, /4 package|12\.00/);
});

test("fitment displays recorded stock independently of compatibility, and stock never produces a quote", () => {
  const records = [
    { kind: "APPLICATION", productReference: "P-1", make: "Honda", model: "Civic", component: "air filter", yearStart: 2020, yearEnd: 2020, requiredConfiguration: "factory airbox", evidenceReference: "app-1" },
    { kind: "INVENTORY", productReference: "P-1", availableQuantity: 4, unitsPerPackage: 2, checkedAt: "2026-11-30T12:00:00Z" },
  ];
  const args = { records, productReference: "P-1", vehicle: { make: "Honda", model: "Civic", year: 2020 } };
  const fitment = inspectPartsDataset({ ...args, task: "CHECK_FITMENT" });
  assert.equal(fitment.cases[0].status, "NEEDS_CLARIFICATION");
  assert.deepEqual(applyExplicitClarification("factory airbox", fitment, records), { currentConfiguration: "factory airbox" });
  const supported = inspectPartsDataset({ ...args, task: "CHECK_FITMENT", configuration: "factory airbox" });
  assert.match(supported.summary, /supports fitment/);
  assert.equal(supported.qualification.stock?.availableQuantity, 4);
  const stock = inspectPartsDataset({ ...args, task: "CHECK_STOCK", now: new Date("2026-11-30T13:00:00Z") });
  assert.equal(stock.qualification.stock?.availableQuantity, 4);
  assert.equal(stock.qualification.proposedAction, null);
  assert.match(followUpFromSnapshot("How many packages are available?", stock, null).summary, /recorded stock/);
  assert.equal(inspectPartsDataset({ ...args, task: "CHECK_STOCK", now: new Date("2026-12-02T13:00:00Z") }).cases[0].status, "INVENTORY_REFRESH_REQUIRED");
  assert.equal(inspectPartsDataset({ ...args, productReference: "other", task: "CHECK_FITMENT" }).cases[0].status, "UNSUPPORTED");
});

test("natural vehicle text resolves only an explicitly named dataset vehicle", () => {
  const records = [{ kind: "APPLICATION", make: "Honda", model: "Civic" }, { kind: "APPLICATION", make: "Honda", model: "Accord" }];
  assert.deepEqual(inferEnquiryVehicle("Air filter for a 2020 Honda Civic", records), { mode: "MODEL", make: "Honda", model: "Civic", year: 2020 });
  assert.deepEqual(inferEnquiryVehicle("Air filter for a Honda Civic", records), { mode: "MODEL", make: "Honda", model: "Civic" });
  assert.equal(inferEnquiryVehicle("Honda Civic or Honda Accord", records), null);
  assert.equal(inferEnquiryVehicle("Audi R8", records), null);
});

test("clarification applies only the fact requested by the persisted decision", () => {
  const asked = (question: string) => ({ cases: [{ questions: [question] }] });
  assert.deepEqual(applyExplicitClarification("2020", asked("What is the vehicle production year?"), []), { year: 2020 });
  assert.deepEqual(applyExplicitClarification("Two units.", asked("How many individual units are required?"), []), { quantity: 2 });
  assert.deepEqual(applyExplicitClarification("Factory airbox.", asked("Confirm the current configuration relevant to engine air filter: factory airbox"), [{ kind: "APPLICATION", requiredConfiguration: "factory airbox" }]), { currentConfiguration: "factory airbox" });
  assert.deepEqual(applyExplicitClarification("2020", asked("How many individual units are required?"), []), {});
});

test("CSV mapping preserves quoted fields and leading zeros and does not convert blank stock to zero", () => {
  const csv = readDatasetCsv('ID,SKU,Stock,Pack,As of\n001,"00042",,1,2026-11-30T12:00:00Z');
  const mapped = mapDatasetCsv(csv, "INVENTORY", { externalId: "ID", productReference: "SKU", availableQuantity: "Stock", unitsPerPackage: "Pack", checkedAt: "As of" });
  assert.deepEqual(mapped, [{ kind: "INVENTORY", externalId: "001", productReference: "00042", unitsPerPackage: 1, checkedAt: "2026-11-30T12:00:00Z" }]);
  assert.equal(validateDatasetImport({ version: "1.0.0", records: mapped }).valid, false);
  assert.throws(() => readDatasetCsv("ID,ID\na,b"), /unique/);
});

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
