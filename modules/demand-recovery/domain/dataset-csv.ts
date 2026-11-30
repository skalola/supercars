import { parse } from "csv-parse/browser/esm/sync";
import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_MAX_RECORDS } from "./partner-import";

export const datasetCsvFields = {
  APPLICATION: {
    required: ["externalId", "productReference", "component", "make", "model", "evidenceReference"],
    optional: ["yearStart", "yearEnd", "requiredConfiguration", "supersedesProductReference"],
  },
  INVENTORY: {
    required: ["externalId", "productReference", "availableQuantity", "unitsPerPackage", "checkedAt"],
    optional: ["unitPriceMinor", "currency", "deliveryDays"],
  },
} as const;

const numericFields = new Set(["yearStart", "yearEnd", "availableQuantity", "unitsPerPackage", "unitPriceMinor", "deliveryDays"]);
export type DatasetCsvKind = keyof typeof datasetCsvFields;
export type DatasetCsv = { headers: string[]; rows: string[][] };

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
