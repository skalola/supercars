import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mapDatasetCsv, readDatasetCsv, suggestDatasetCsvMapping } from "@/modules/demand-recovery/domain/dataset-csv";
import { summarizeDatasetCoverage } from "@/modules/demand-recovery/domain/dataset-coverage";
import { validateDatasetImport } from "@/modules/demand-recovery/domain/dataset-import";
import { PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";

test("the published retailer samples import and report actual coverage gaps", () => {
  const applications = readDatasetCsv(readFileSync("public/samples/retailer-pilot-applications.csv", "utf8"));
  const inventory = readDatasetCsv(readFileSync("public/samples/retailer-pilot-inventory.csv", "utf8"));
  const result = validateDatasetImport({ version: PARTNER_IMPORT_VERSION, records: [
    ...mapDatasetCsv(applications, "APPLICATION", suggestDatasetCsvMapping(applications, "APPLICATION")),
    ...mapDatasetCsv(inventory, "INVENTORY", suggestDatasetCsvMapping(inventory, "INVENTORY")),
  ] });
  assert.ok(result.valid);
  const report = summarizeDatasetCoverage(result.source.records, new Date("2026-12-01T12:00:00Z"));
  assert.deepEqual(report.coverage.map(({ model, applications, exclusions }) => [model, applications, exclusions]), [
    ["458 Italia", 2, 0], ["488 GTB", 0, 1],
  ]);
  assert.equal(report.currentStock, 0);
  assert.equal(report.outOfDateStock, 1);
  assert.equal(report.skusWithoutStock, 1);
});

test("stock-only and unbounded applications report distinct gaps", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.equal(summarizeDatasetCoverage([{ kind: "INVENTORY", checkedAt: now.toISOString() }], now).coverage.length, 0);
  const report = summarizeDatasetCoverage([{ kind: "APPLICATION", make: "Ferrari", model: "458 Italia", productReference: "DEMO" }], now);
  assert.equal(report.applicationsWithoutYearBounds, 1);
  assert.equal(report.coverage[0].from, undefined);
});
