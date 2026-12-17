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

test("supplier column names preserve product restrictions, exclusions and exact predecessor IDs", () => {
  const csv = readDatasetCsv([
    "row id,sku,component,make,model,from year,through year,vehicle trim,required engine code,required transmission code,fitment status,supersedes sku,evidence id",
    "r1,00091,pads,Example,S,2020,2022,Base,A1,T2,EXCLUDED,00074,src-1",
  ].join("\n"));
  const records = mapDatasetCsv(csv, "APPLICATION", suggestDatasetCsvMapping(csv, "APPLICATION"));
  const imported = validateDatasetImport({ version: PARTNER_IMPORT_VERSION, records });
  assert.ok(imported.valid);
  assert.deepEqual(imported.source.records[0], { kind: "APPLICATION", externalId: "r1", productReference: "00091",
    component: "pads", make: "Example", model: "S", yearStart: 2020, yearEnd: 2022, requiredVariant: "Base",
    requiredEngine: "A1", requiredTransmission: "T2", fitmentDecision: "EXCLUDED",
    supersedesProductReference: "00074", evidenceReference: "src-1" });
});

test("ambiguous exclusion columns require a mapping before the application is accepted", () => {
  const csv = readDatasetCsv("row id,sku,component,make,model,fitment status,application decision,evidence id\nr,007,pads,Example,S,EXCLUDED,EXCLUDED,ref");
  const mapping = suggestDatasetCsvMapping(csv, "APPLICATION");
  assert.equal(mapping.fitmentDecision, "");
  assert.throws(() => mapDatasetCsv(csv, "APPLICATION", mapping), /Map the catalog restriction fitmentDecision/);
  assert.equal(mapDatasetCsv(csv, "APPLICATION", { ...mapping, fitmentDecision: "application decision" })[0].fitmentDecision, "EXCLUDED");
});
