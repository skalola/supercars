import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_MAX_RECORDS, PARTNER_IMPORT_VERSION, previewPartnerImport, type PartnerImportIssue } from "./partner-import";

export const applicationOptionalFields = ["yearStart", "yearEnd", "requiredConfiguration", "supersedesProductReference",
  "requiredVariant", "requiredEngine", "requiredTransmission", "fitmentDecision", "companionReference", "companionRelationship",
  "productName", "productBrand", "productType"] as const;
const applicationFields = ["externalId", "productReference", "component", "make", "model", "evidenceReference", ...applicationOptionalFields];
const inventoryFields = ["externalId", "productReference", "availableQuantity", "unitsPerPackage", "checkedAt", "deliveryDays", "unitPriceMinor", "currency"];

export function validateDatasetImport(input: unknown) {
  const preview = previewPartnerImport(input);
  const issues: PartnerImportIssue[] = [...preview.issues];
  const records = isRecord(input) && Array.isArray(input.records) ? input.records : [];
  if (records.length === 0 || records.length >= PARTNER_IMPORT_MAX_RECORDS) issues.push({ index: null, field: "records", message: `Supply 1 to ${PARTNER_IMPORT_MAX_RECORDS - 1} dataset rows, leaving space for the enquiry.` });
  if (new TextEncoder().encode(JSON.stringify(input) ?? "").length > PARTNER_IMPORT_MAX_BYTES) issues.push({ index: null, field: "payload", message: "Dataset exceeds the import byte limit." });
  if (issues.length) return { valid: false as const, issues };

  const ids = new Set<string>();
  const applications = new Set<string>();
  const inventory = new Map<string, number>();
  const normalized = records.flatMap<Record<string, string | number>>((record, index) => {
    if (!isRecord(record) || (record.kind !== "APPLICATION" && record.kind !== "INVENTORY")) {
      issues.push({ index, field: "kind", message: "Datasets accept application and inventory rows only." });
      return [];
    }
    const fields = record.kind === "APPLICATION" ? applicationFields : inventoryFields;
    const values = Object.fromEntries(fields.flatMap<[string, string | number]>((field) => {
      const value = record[field];
      if (typeof value === "string" && value.trim()) return [[field, value.trim()]];
      if (typeof value === "number") return [[field, value]];
      return [];
    }));
    const id = String(values.externalId);
    const product = String(values.productReference);
    if (ids.has(id)) issues.push({ index, field: "externalId", message: "Duplicate source record ID." });
    ids.add(id);
    if (record.kind === "APPLICATION") applications.add(product);
    else {
      if (inventory.has(product)) issues.push({ index, field: "productReference", message: "Supply a single inventory snapshot per product." });
      inventory.set(product, index);
      const checkedAt = String(values.checkedAt);
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(checkedAt) || !Number.isFinite(Date.parse(checkedAt))) issues.push({ index, field: "checkedAt", message: "Supply a valid ISO stock-check timestamp with a timezone." });
    }
    return [{ kind: record.kind, ...values }];
  });
  // A stock-only feed has no application claims. Mixed feeds still require matching references.
  for (const [product, index] of inventory) if (applications.size && !applications.has(product)) issues.push({ index, field: "productReference", message: "Inventory must reference a product with an application row in a mixed dataset." });
  return issues.length ? { valid: false as const, issues } : { valid: true as const, source: { version: PARTNER_IMPORT_VERSION, records: normalized } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
