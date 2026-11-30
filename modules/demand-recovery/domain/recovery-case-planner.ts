import { previewPartnerImport } from "./partner-import";

export type RecoveryCaseStatus = "NEEDS_CLARIFICATION" | "UNSUPPORTED" | "INVENTORY_REFRESH_REQUIRED" | "UNAVAILABLE" | "READY_FOR_APPROVAL";

export type RecoveryCasePreview = {
  requestReference: string;
  pilotCohort: "BASELINE" | "ASSISTED" | null;
  decisionContext: "FACTORY_IDENTITY_ONLY" | "CONFIRMED_CONFIGURATION";
  status: RecoveryCaseStatus;
  productReference: string | null;
  evidenceReferences: string[];
  reasons: string[];
  questions: string[];
  proposedAction: null | {
    type: "PREPARE_DRAFT_QUOTE";
    approval: "REQUIRED";
    execution: "BLOCKED";
    quantity: number;
    price: null | { amountMinor: number; currency: string };
    inventoryCheckedAt: string;
    deliveryDays: number | null;
  };
};

export function planRecoveryCases(input: unknown, now = new Date()): RecoveryCasePreview[] {
  if (!previewPartnerImport(input).valid || !isRecord(input) || !Array.isArray(input.records)) return [];
  const records = input.records.filter(isRecord);
  const applications = records.filter((record) => record.kind === "APPLICATION");
  const inventory = records.filter((record) => record.kind === "INVENTORY");
  return records.filter((record) => record.kind === "UNRESOLVED_REQUEST").map((request) => planRequest(request, applications, inventory, now));
}

function planRequest(request: Record<string, unknown>, applications: Record<string, unknown>[], inventory: Record<string, unknown>[], now: Date): RecoveryCasePreview {
  const currentConfiguration = text(request.currentConfiguration);
  const pilotCohort: RecoveryCasePreview["pilotCohort"] = request.pilotCohort === "BASELINE" || request.pilotCohort === "ASSISTED" ? request.pilotCohort : null;
  const base = { requestReference: String(request.externalId), pilotCohort, decisionContext: currentConfiguration ? "CONFIRMED_CONFIGURATION" as const : "FACTORY_IDENTITY_ONLY" as const, productReference: null, evidenceReferences: [], proposedAction: null };
  if (!text(request.make) || !text(request.model)) return {
    ...base, status: "NEEDS_CLARIFICATION", reasons: ["The request has not been resolved to a catalog make and model."],
    questions: ["Resolve the supplied VIN or provide the vehicle make and model before evaluating applications."],
  };
  const vehicleApplications = applications.filter((item) => applicationMatches(item, request));
  const application = vehicleApplications.find((item) => !text(item.requiredConfiguration) || same(item.requiredConfiguration, currentConfiguration)) ?? vehicleApplications[0];
  if (!application) return { ...base, status: "UNSUPPORTED", reasons: ["No reviewed application record covers this make and model."], questions: [] };
  const productReference = String(application.productReference);
  const evidenceReferences = [String(application.evidenceReference)];
  const requiredConfiguration = text(application.requiredConfiguration);
  if (requiredConfiguration && (!currentConfiguration || !same(requiredConfiguration, currentConfiguration))) return {
    ...base, productReference, evidenceReferences, status: "NEEDS_CLARIFICATION",
    reasons: ["The application has a vehicle-configuration condition that is not confirmed."],
    questions: [`Confirm whether the current vehicle configuration is: ${requiredConfiguration}`],
  };
  const stock = inventory.find((item) => item.productReference === application.productReference);
  if (!stock || !fresh(stock.checkedAt, now)) return {
    ...base, productReference, evidenceReferences, status: "INVENTORY_REFRESH_REQUIRED",
    reasons: ["Current inventory and delivery constraints must be rechecked before preparing a draft."], questions: [],
  };
  if (Number(stock.availableQuantity) < 1) return {
    ...base, productReference, evidenceReferences, status: "UNAVAILABLE",
    reasons: ["The reviewed product is currently unavailable."], questions: [],
  };
  const amountMinor = Number.isInteger(stock.unitPriceMinor) ? Number(stock.unitPriceMinor) : null;
  const currency = text(stock.currency)?.toUpperCase() ?? null;
  return {
    ...base, productReference, evidenceReferences, status: "READY_FOR_APPROVAL", reasons: ["Vehicle configuration, application evidence, and fresh inventory satisfy the preview checks."], questions: [],
    proposedAction: { type: "PREPARE_DRAFT_QUOTE", approval: "REQUIRED", execution: "BLOCKED", quantity: Math.min(2, Number(stock.availableQuantity)), price: amountMinor !== null && currency ? { amountMinor, currency } : null, inventoryCheckedAt: String(stock.checkedAt), deliveryDays: Number.isInteger(stock.deliveryDays) ? Number(stock.deliveryDays) : null },
  };
}

function applicationMatches(application: Record<string, unknown>, request: Record<string, unknown>) {
  if (!same(application.make, request.make) || !same(application.model, request.model)) return false;
  if (!Number.isInteger(request.year)) return true;
  const year = Number(request.year);
  return (!Number.isInteger(application.yearStart) || year >= Number(application.yearStart))
    && (!Number.isInteger(application.yearEnd) || year <= Number(application.yearEnd));
}

function fresh(value: unknown, now: Date) {
  if (typeof value !== "string") return false;
  const checkedAt = new Date(value);
  return Number.isFinite(checkedAt.getTime()) && checkedAt <= now && now.getTime() - checkedAt.getTime() <= 24 * 60 * 60 * 1_000;
}

function same(left: unknown, right: unknown) {
  return text(left)?.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === text(right)?.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
