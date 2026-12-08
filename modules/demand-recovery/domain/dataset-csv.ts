import { parse } from "csv-parse/browser/esm/sync";
import { applicationOptionalFields } from "./dataset-import";
import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_MAX_RECORDS } from "./partner-import";

export const datasetCsvFields = {
  APPLICATION: {
    required: ["externalId", "productReference", "component", "make", "model", "evidenceReference"],
    optional: applicationOptionalFields,
  },
  INVENTORY: {
    required: ["externalId", "productReference", "availableQuantity", "unitsPerPackage", "checkedAt"],
    optional: ["unitPriceMinor", "currency", "deliveryDays"],
  },
} as const;

const numericFields = new Set(["yearStart", "yearEnd", "availableQuantity", "unitsPerPackage", "unitPriceMinor", "deliveryDays"]);
export type DatasetCsvKind = keyof typeof datasetCsvFields;
export type DatasetCsv = { headers: string[]; rows: string[][] };

const columnAliases: Record<string, string[]> = {
  externalId: ["row id", "record id", "source id"],
  productReference: ["sku", "part number", "product code"],
  availableQuantity: ["stock count", "quantity available", "on hand"],
  unitsPerPackage: ["pack quantity", "pack size", "units per pack"],
  checkedAt: ["stock updated", "last stock check", "inventory timestamp"],
  unitPriceMinor: ["price minor units", "price cents", "package price cents"],
  yearStart: ["from year", "start year"],
  yearEnd: ["through year", "end year"],
  requiredVariant: ["required trim", "vehicle trim"],
  requiredEngine: ["required engine code"],
  requiredTransmission: ["required transmission code"],
  fitmentDecision: ["application decision", "fitment status"],
  supersedesProductReference: ["supersedes part number", "supersedes sku"],
  evidenceReference: ["evidence id", "application source", "source reference"],
};

function matchingHeaders(csv: DatasetCsv, field: string) {
  const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const options = [field, ...(columnAliases[field] ?? [])].map(normalize);
  return csv.headers.filter((header) => options.includes(normalize(header)));
}

export function suggestDatasetCsvMapping(csv: DatasetCsv, kind: DatasetCsvKind) {
  const fields = datasetCsvFields[kind];
  return Object.fromEntries([...fields.required, ...fields.optional].map((field) => {
    const matches = matchingHeaders(csv, field);
    return [field, matches.length === 1 ? matches[0] : ""];
  }));
}

export function readDatasetCsv(text: string): DatasetCsv {
  if (new TextEncoder().encode(text).length > PARTNER_IMPORT_MAX_BYTES) throw new Error("CSV exceeds the import byte limit.");
  const [headers, ...rows] = parse(text, { bom: true, skip_empty_lines: true, trim: true, to: PARTNER_IMPORT_MAX_RECORDS + 1 }) as string[][];
  if (!headers?.length || !rows.length) throw new Error("Include a header and at least one data row.");
  if (headers.some((header) => !header) || new Set(headers).size !== headers.length) throw new Error("Column headers must be nonempty and unique.");
  if (rows.length >= PARTNER_IMPORT_MAX_RECORDS) throw new Error("Leave one record slot available for the enquiry.");
  return { headers, rows };
}

export function mapDatasetCsv(csv: DatasetCsv, kind: DatasetCsvKind, mapping: Record<string, string>) {
  const { required, optional } = datasetCsvFields[kind];
  for (const field of required) if (!csv.headers.includes(mapping[field])) throw new Error(`Map the required field ${field}.`);
  if (kind === "APPLICATION") {
    for (const field of ["yearStart", "yearEnd", "requiredConfiguration", "requiredVariant", "requiredEngine", "requiredTransmission", "fitmentDecision"]) {
      if (csv.headers.includes(mapping[field])) continue;
      const columns = matchingHeaders(csv, field).map(header => csv.headers.indexOf(header));
      if (csv.rows.some(row => columns.some(index => row[index]?.trim()))) {
        throw new Error(`Map the catalog restriction ${field} before previewing fitment.`);
      }
    }
  }
  return csv.rows.map((row) => {
    const record: Record<string, string | number> = { kind };
    for (const field of [...required, ...optional]) {
      const value = row[csv.headers.indexOf(mapping[field])]?.trim();
      if (!value) continue;
      record[field] = numericFields.has(field) && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : value;
    }
    return record;
  });
}
