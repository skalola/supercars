import { evaluateSolutionFitment, hasStructuredFitment } from "./parts-fitment";
import { previewPartnerImport } from "./partner-import";

export type RecoveryCaseStatus = "NEEDS_CLARIFICATION" | "UNSUPPORTED" | "INVENTORY_REFRESH_REQUIRED" | "UNAVAILABLE" | "READY_FOR_APPROVAL";

export type RecoveryCasePreview = {
  requestReference: string;
  requestedComponent: string | null;
  requestedQuantity: number | null;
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
    requestedUnits: number;
    unitsPerPackage: number;
    suppliedUnits: number;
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
  const requestedComponent = text(request.requestedComponent);
  const requestedQuantity = positiveInteger(request.quantity) ? Number(request.quantity) : null;
  const pilotCohort: RecoveryCasePreview["pilotCohort"] = request.pilotCohort === "BASELINE" || request.pilotCohort === "ASSISTED" ? request.pilotCohort : null;
  const base = { requestReference: String(request.externalId), requestedComponent, requestedQuantity, pilotCohort, decisionContext: currentConfiguration ? "CONFIRMED_CONFIGURATION" as const : "FACTORY_IDENTITY_ONLY" as const, productReference: null, evidenceReferences: [], proposedAction: null };
  if (!text(request.make) || !text(request.model)) return {
    ...base, status: "NEEDS_CLARIFICATION", reasons: ["The request has not been resolved to a catalog make and model."],
    questions: ["Resolve the supplied VIN or provide the vehicle make and model before evaluating applications."],
  };
  if (!Number.isInteger(request.year)) return {
    ...base, status: "NEEDS_CLARIFICATION", reasons: ["The vehicle production year is required for application-range checks."],
    questions: ["What is the vehicle production year?"],
  };
  if (!requestedComponent) return {
    ...base, status: "NEEDS_CLARIFICATION", reasons: ["The requested component has not been identified."],
    questions: ["Which component does the customer need?"],
  };
  if (requestedQuantity === null) return {
    ...base, status: "NEEDS_CLARIFICATION", reasons: ["The required unit quantity has not been confirmed."],
    questions: ["How many individual units are required?"],
  };
  const selectedProductReference = text(request.selectedProductReference);
  const vehicleApplications = applications.filter((item) => (!selectedProductReference || item.productReference === selectedProductReference) && applicationMatches(item, request));
  if (vehicleApplications.length === 0) return { ...base, status: "UNSUPPORTED", reasons: [`No reviewed application record covers ${requestedComponent} for this make, model, and year.`], questions: [] };
  const structuredByProduct = new Map([...new Set(vehicleApplications.map((item) => item.productReference))].map((reference) => {
    const candidates = vehicleApplications.filter((item) => item.productReference === reference);
    return [reference, candidates.some(hasStructuredFitment) ? evaluateSolutionFitment(candidates, {
      make: text(request.make) ?? undefined, model: text(request.model) ?? undefined, year: Number(request.year),
      vehicleVariant: text(request.vehicleVariant) ?? undefined,
    }, currentConfiguration ?? undefined) : null] as const;
  }));
  const configurationMatches = vehicleApplications.filter((item) => {
    const fitment = structuredByProduct.get(item.productReference);
    return fitment ? fitment.status === "SUPPORTED" && fitment.evidence.includes(String(item.evidenceReference))
      : applicationConfigurationMatches(item.requiredConfiguration, currentConfiguration, request.vehicleVariant);
  });
  if (configurationMatches.length === 0) {
    const decisions = [...structuredByProduct.values()];
    const conditions = new Set<string>();
    for (const decision of decisions) {
      if (decision?.status === "CONDITIONAL") decision.conditions.forEach(condition => conditions.add(condition));
    }
    for (const row of vehicleApplications) {
      if (!structuredByProduct.get(row.productReference) && !currentConfiguration && !text(request.vehicleVariant)
        && typeof row.requiredConfiguration === "string") conditions.add(row.requiredConfiguration);
    }
    const evidenceReferences = evidence(vehicleApplications);
    if (conditions.size) return {
      ...base, evidenceReferences, status: "NEEDS_CLARIFICATION",
      reasons: ["Fitment depends on a vehicle detail that has not been confirmed."],
      questions: [`Which of these application conditions does the vehicle meet? ${[...conditions].join(", ")}`],
    };
    const reason = decisions.some(decision => decision?.status === "CONFLICTING")
      ? "The application records conflict. Specialist review is required."
      : decisions.every(decision => decision?.status === "INCOMPATIBLE")
        ? "The reviewed application records explicitly exclude the supplied vehicle or configuration."
        : "The supplied vehicle details do not satisfy a reviewed application.";
    return { ...base, evidenceReferences, status: "UNSUPPORTED", reasons: [reason], questions: [] };
  }
  const productReferences = [...new Set(configurationMatches.map((item) => String(item.productReference)))];
  if (productReferences.length !== 1) return { ...base, evidenceReferences: evidence(configurationMatches), status: "NEEDS_CLARIFICATION", reasons: ["More than one product matches the details supplied. Select the product the customer means."], questions: ["Which listed product should we check?"] };
  const application = configurationMatches[0];
  const productReference = String(application.productReference);
  const evidenceReferences = evidence(configurationMatches);
  const stock = inventory.find((item) => item.productReference === application.productReference);
  if (!stock || !fresh(stock.checkedAt, now)) return {
    ...base, productReference, evidenceReferences, status: "INVENTORY_REFRESH_REQUIRED",
    reasons: ["Current inventory and delivery constraints must be rechecked before preparing a draft."], questions: [],
  };
  const unitsPerPackage = positiveInteger(stock.unitsPerPackage) ? Number(stock.unitsPerPackage) : null;
  if (unitsPerPackage === null) return {
    ...base, productReference, evidenceReferences, status: "UNSUPPORTED",
    reasons: ["The product packaging quantity is missing or invalid."], questions: [],
  };
  const packageQuantity = Math.ceil(requestedQuantity / unitsPerPackage);
  if (Number(stock.availableQuantity) < packageQuantity) return {
    ...base, productReference, evidenceReferences, status: "UNAVAILABLE",
    reasons: [`The reviewed product cannot supply ${requestedQuantity} requested units from current package inventory.`], questions: [],
  };
  const amountMinor = Number.isInteger(stock.unitPriceMinor) ? Number(stock.unitPriceMinor) : null;
  const currency = text(stock.currency)?.toUpperCase() ?? null;
  return {
    ...base, productReference, evidenceReferences, status: "READY_FOR_APPROVAL", reasons: ["Vehicle configuration, application evidence, and fresh inventory satisfy the preview checks."], questions: [],
    proposedAction: { type: "PREPARE_DRAFT_QUOTE", approval: "REQUIRED", execution: "BLOCKED", quantity: packageQuantity, requestedUnits: requestedQuantity, unitsPerPackage, suppliedUnits: packageQuantity * unitsPerPackage, price: amountMinor !== null && currency ? { amountMinor, currency } : null, inventoryCheckedAt: String(stock.checkedAt), deliveryDays: Number.isInteger(stock.deliveryDays) ? Number(stock.deliveryDays) : null },
  };
}

export function applicationConfigurationMatches(requirement: unknown, configuration: unknown, variant: unknown) {
  if (!text(requirement)) return true;
  const confirmed = text(configuration) ?? text(variant);
  return Boolean(confirmed && same(requirement, confirmed));
}

export function applicationMatches(application: Record<string, unknown>, request: Record<string, unknown>) {
  if (!same(application.make, request.make) || !same(application.model, request.model) || !same(application.component, request.requestedComponent)) return false;
  const year = Number(request.year);
  return (!Number.isInteger(application.yearStart) || year >= Number(application.yearStart))
    && (!Number.isInteger(application.yearEnd) || year <= Number(application.yearEnd));
}

function evidence(applications: Record<string, unknown>[]) {
  return [...new Set(applications.map((item) => text(item.evidenceReference)).filter((item): item is string => Boolean(item)))];
}

function positiveInteger(value: unknown) {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 100;
}

export function fresh(value: unknown, now: Date) {
  if (typeof value !== "string") return false;
  const checkedAt = new Date(value);
  return Number.isFinite(checkedAt.getTime()) && checkedAt <= now && now.getTime() - checkedAt.getTime() <= 24 * 60 * 60 * 1_000;
}

export function same(left: unknown, right: unknown) {
  return text(left)?.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === text(right)?.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
