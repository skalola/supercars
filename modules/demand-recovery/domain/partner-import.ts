export const PARTNER_IMPORT_VERSION = "1.0.0" as const;
export const PARTNER_IMPORT_MAX_RECORDS = 100;
export const PARTNER_IMPORT_MAX_BYTES = 128 * 1024;

export const PARTNER_IMPORT_KINDS = ["UNRESOLVED_REQUEST", "APPLICATION", "INVENTORY", "OUTCOME"] as const;
export type PartnerImportKind = typeof PARTNER_IMPORT_KINDS[number];

export type PartnerImportIssue = { index: number | null; field: string; message: string };
export type PartnerImportPreview = {
  valid: boolean;
  version: typeof PARTNER_IMPORT_VERSION;
  recordCount: number;
  acceptedCount: number;
  counts: Record<PartnerImportKind, number>;
  issues: PartnerImportIssue[];
  action: "PREVIEW_ONLY";
  privateHistoryAccess: "NOT_REQUESTED";
};

export function previewPartnerImport(input: unknown): PartnerImportPreview {
  const counts = emptyCounts();
  const issues: PartnerImportIssue[] = [];
  if (!isRecord(input)) return result(0, counts, [{ index: null, field: "payload", message: "Import payload must be a JSON object." }]);
  if (input.version !== PARTNER_IMPORT_VERSION) issues.push({ index: null, field: "version", message: `Version must be ${PARTNER_IMPORT_VERSION}.` });
  if (!Array.isArray(input.records)) return result(0, counts, [...issues, { index: null, field: "records", message: "Records must be an array." }]);
  if (input.records.length > PARTNER_IMPORT_MAX_RECORDS) issues.push({ index: null, field: "records", message: `At most ${PARTNER_IMPORT_MAX_RECORDS} records are allowed.` });

  input.records.slice(0, PARTNER_IMPORT_MAX_RECORDS).forEach((record, index) => {
    if (!isRecord(record) || !PARTNER_IMPORT_KINDS.includes(record.kind as PartnerImportKind)) {
      issues.push({ index, field: "kind", message: "Record kind is unsupported." });
      return;
    }
    const kind = record.kind as PartnerImportKind;
    const before = issues.length;
    requiredText(record, "externalId", index, issues, 120);
    if ("vehicleHistory" in record || "ownerData" in record || "documents" in record) {
      issues.push({ index, field: "privateData", message: "Embedded owner history and documents are not accepted. Supply an authorized opaque reference only." });
    }
    if (kind === "UNRESOLVED_REQUEST") validateRequest(record, index, issues);
    if (kind === "APPLICATION") validateApplication(record, index, issues);
    if (kind === "INVENTORY") validateInventory(record, index, issues);
    if (kind === "OUTCOME") validateOutcome(record, index, issues);
    if (issues.length === before) counts[kind] += 1;
  });
  return result(input.records.length, counts, issues);
}

function validateRequest(record: Record<string, unknown>, index: number, issues: PartnerImportIssue[]) {
  requiredText(record, "requestText", index, issues, 1_000);
  const hasVin = optionalText(record, "vin", index, issues, 32);
  const hasMake = optionalText(record, "make", index, issues, 100);
  const hasModel = optionalText(record, "model", index, issues, 140);
  optionalYear(record, "year", index, issues);
  optionalText(record, "objective", index, issues, 300);
  optionalText(record, "requestedComponent", index, issues, 160);
  if (record.quantity !== undefined) positiveInteger(record, "quantity", index, issues, 100);
  optionalText(record, "currentConfiguration", index, issues, 300);
  optionalText(record, "vehicleHistoryReference", index, issues, 160);
  if (record.pilotCohort !== undefined && !["BASELINE", "ASSISTED"].includes(String(record.pilotCohort))) issues.push({ index, field: "pilotCohort", message: "pilotCohort must be BASELINE or ASSISTED." });
  if (!hasVin && !(hasMake && hasModel)) issues.push({ index, field: "vehicle", message: "Supply a VIN or both make and model." });
}

function validateApplication(record: Record<string, unknown>, index: number, issues: PartnerImportIssue[]) {
  for (const field of ["productReference", "component", "make", "model", "evidenceReference"] as const) requiredText(record, field, index, issues, 160);
  optionalText(record, "supersedesProductReference", index, issues, 160);
  optionalText(record, "requiredConfiguration", index, issues, 300);
  for (const field of ["requiredVariant", "requiredEngine", "requiredTransmission", "companionReference", "productName", "productBrand", "productType"] as const) {
    optionalText(record, field, index, issues, 160);
  }
  if (record.fitmentDecision !== undefined && !["SUPPORTED", "EXCLUDED"].includes(String(record.fitmentDecision))) {
    issues.push({ index, field: "fitmentDecision", message: "Use SUPPORTED or EXCLUDED." });
  }
  if ((record.companionReference !== undefined || record.companionRelationship !== undefined)
    && (typeof record.companionReference !== "string" || !["REQUIRED", "OPTIONAL", "CONDITIONAL"].includes(String(record.companionRelationship)))) {
    issues.push({ index, field: "companionRelationship", message: "A companion requires a catalog reference and a REQUIRED, OPTIONAL, or CONDITIONAL classification." });
  }
  optionalYear(record, "yearStart", index, issues);
  optionalYear(record, "yearEnd", index, issues);
  if (typeof record.yearStart === "number" && typeof record.yearEnd === "number" && record.yearStart > record.yearEnd) issues.push({ index, field: "yearEnd", message: "yearEnd cannot precede yearStart." });
}

function validateInventory(record: Record<string, unknown>, index: number, issues: PartnerImportIssue[]) {
  requiredText(record, "productReference", index, issues, 160);
  requiredText(record, "checkedAt", index, issues, 40);
  nonNegativeInteger(record, "availableQuantity", index, issues);
  positiveInteger(record, "unitsPerPackage", index, issues, 100);
  if (record.deliveryDays !== undefined) nonNegativeInteger(record, "deliveryDays", index, issues);
  if (record.unitPriceMinor !== undefined) nonNegativeInteger(record, "unitPriceMinor", index, issues);
  optionalText(record, "currency", index, issues, 3);
}

function validateOutcome(record: Record<string, unknown>, index: number, issues: PartnerImportIssue[]) {
  requiredText(record, "requestReference", index, issues, 120);
  requiredText(record, "occurredAt", index, issues, 40);
  if (!["PURCHASED", "CANCELLED", "UNAVAILABLE", "INSTALLED", "RETURNED", "INCORRECT_FITMENT", "UNRESOLVED"].includes(String(record.outcome))) issues.push({ index, field: "outcome", message: "Outcome is unsupported." });
}

function requiredText(record: Record<string, unknown>, field: string, index: number, issues: PartnerImportIssue[], max: number) {
  const value = record[field];
  if (typeof value !== "string" || !value.trim() || value.length > max) issues.push({ index, field, message: `${field} is required and must be at most ${max} characters.` });
}

function optionalText(record: Record<string, unknown>, field: string, index: number, issues: PartnerImportIssue[], max: number) {
  const value = record[field];
  if (value === undefined || value === null || value === "") return false;
  if (typeof value !== "string" || value.length > max) issues.push({ index, field, message: `${field} must be text of at most ${max} characters.` });
  return typeof value === "string" && Boolean(value.trim()) && value.length <= max;
}

function optionalYear(record: Record<string, unknown>, field: string, index: number, issues: PartnerImportIssue[]) {
  const value = record[field];
  if (value !== undefined && (!Number.isInteger(value) || Number(value) < 1886 || Number(value) > 2200)) issues.push({ index, field, message: `${field} must be a valid vehicle year.` });
}

function nonNegativeInteger(record: Record<string, unknown>, field: string, index: number, issues: PartnerImportIssue[]) {
  const value = record[field];
  if (!Number.isInteger(value) || Number(value) < 0) issues.push({ index, field, message: `${field} must be a non-negative integer.` });
}

function positiveInteger(record: Record<string, unknown>, field: string, index: number, issues: PartnerImportIssue[], max: number) {
  const value = record[field];
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > max) issues.push({ index, field, message: `${field} must be an integer from 1 to ${max}.` });
}

function result(recordCount: number, counts: Record<PartnerImportKind, number>, issues: PartnerImportIssue[]): PartnerImportPreview {
  const acceptedCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return { valid: issues.length === 0, version: PARTNER_IMPORT_VERSION, recordCount, acceptedCount, counts, issues: issues.slice(0, 100), action: "PREVIEW_ONLY", privateHistoryAccess: "NOT_REQUESTED" };
}

function emptyCounts(): Record<PartnerImportKind, number> {
  return { UNRESOLVED_REQUEST: 0, APPLICATION: 0, INVENTORY: 0, OUTCOME: 0 };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
