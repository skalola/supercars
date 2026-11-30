import assert from "node:assert/strict";
import test from "node:test";
import { PARTNER_IMPORT_MAX_RECORDS, previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";

const records = [
  { kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", requestedComponent: "engine air filter", quantity: 2, vin: "ZFFEW59A080159742" },
  { kind: "APPLICATION", externalId: "a1", productReference: "p1", component: "engine air filter", make: "Ferrari", model: "F430", evidenceReference: "catalog-row-1" },
  { kind: "INVENTORY", externalId: "i1", productReference: "p1", availableQuantity: 2, unitsPerPackage: 1, checkedAt: "2026-11-30T00:00:00.000Z" },
  { kind: "OUTCOME", externalId: "o1", requestReference: "r1", outcome: "UNRESOLVED", occurredAt: "2026-11-30T00:00:00.000Z" },
];

test("partner preview validates all four bounded import contracts without executing actions", () => {
  const preview = previewPartnerImport({ version: "1.0.0", records });
  assert.equal(preview.valid, true);
  assert.equal(preview.acceptedCount, 4);
  assert.deepEqual(preview.counts, { UNRESOLVED_REQUEST: 1, APPLICATION: 1, INVENTORY: 1, OUTCOME: 1 });
  assert.equal(preview.action, "PREVIEW_ONLY");
  assert.equal(preview.privateHistoryAccess, "NOT_REQUESTED");
});

test("partner preview bounds explicit component, unit quantity, and packaging contracts", () => {
  const invalid = previewPartnerImport({ version: "1.0.0", records: [
    { ...records[0], quantity: 0 },
    { ...records[1], component: "" },
    { ...records[2], unitsPerPackage: 0 },
  ] });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.issues.some((issue) => issue.field === "quantity"));
  assert.ok(invalid.issues.some((issue) => issue.field === "component"));
  assert.ok(invalid.issues.some((issue) => issue.field === "unitsPerPackage"));
});

test("partner preview rejects embedded private history and incomplete vehicle context", () => {
  const preview = previewPartnerImport({ version: "1.0.0", records: [{ kind: "UNRESOLVED_REQUEST", externalId: "r1", requestText: "Need filters", vehicleHistory: { owner: "private" } }] });
  assert.equal(preview.valid, false);
  assert.ok(preview.issues.some((issue) => issue.field === "privateData"));
  assert.ok(preview.issues.some((issue) => issue.field === "vehicle"));
});

test("partner preview accepts only explicit controlled pilot cohorts", () => {
  assert.equal(previewPartnerImport({ version: "1.0.0", records: [{ ...records[0], pilotCohort: "ASSISTED" }] }).valid, true);
  const invalid = previewPartnerImport({ version: "1.0.0", records: [{ ...records[0], pilotCohort: "RANDOM" }] });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.issues.some((issue) => issue.field === "pilotCohort"));
});

test("partner preview is capped and application ranges fail closed", () => {
  const tooMany = previewPartnerImport({ version: "1.0.0", records: Array.from({ length: PARTNER_IMPORT_MAX_RECORDS + 1 }, (_, index) => ({ ...records[0], externalId: `r${index}` })) });
  assert.equal(tooMany.valid, false);
  assert.match(tooMany.issues[0].message, /at most/i);
  const range = previewPartnerImport({ version: "1.0.0", records: [{ ...records[1], yearStart: 2020, yearEnd: 2010 }] });
  assert.equal(range.valid, false);
  assert.ok(range.issues.some((issue) => issue.field === "yearEnd"));
});
