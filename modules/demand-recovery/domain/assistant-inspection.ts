import { evaluateSolutionFitment, hasStructuredFitment } from "./parts-fitment";
import { applicationConfigurationMatches, applicationMatches, fresh } from "./recovery-case-planner";

export type InspectionTask = "CHECK_FITMENT" | "CHECK_STOCK";

export function inspectPartsDataset(input: {
  task: InspectionTask;
  productReference: string;
  records: readonly unknown[];
  vehicle?: { make?: string; model?: string; year?: number; vehicleVariant?: string };
  configuration?: string;
  requestedQuantity?: number;
  now?: Date;
}) {
  const { task, productReference, vehicle, configuration, requestedQuantity, now = new Date() } = input;
  const productRecords = input.records.filter((row): row is Record<string, unknown> => isObject(row) && row.productReference === productReference);
  const applications = productRecords.filter((row) => row.kind === "APPLICATION");
  const inventory = productRecords.find((row) => row.kind === "INVENTORY");
  const matches = task === "CHECK_FITMENT" && Number.isInteger(vehicle?.year)
    ? applications.filter((row) => applicationMatches(row, { ...vehicle, requestedComponent: row.component }))
    : [];
  const structured = matches.some(hasStructuredFitment) && vehicle ? evaluateSolutionFitment(matches, vehicle, configuration) : null;
  const compatible = structured ? matches.filter((row) => structured.status === "SUPPORTED" && structured.evidence.includes(String(row.evidenceReference)))
    : matches.filter((row) => applicationConfigurationMatches(row.requiredConfiguration, configuration, vehicle?.vehicleVariant));
  const stock = inventory ? {
    availableQuantity: inventory.availableQuantity, unitsPerPackage: inventory.unitsPerPackage, checkedAt: inventory.checkedAt,
    deliveryDays: inventory.deliveryDays, unitPriceMinor: inventory.unitPriceMinor, currency: inventory.currency,
  } : null;
  let summary: string;
  let status: "UNSUPPORTED" | "INVENTORY_REFRESH_REQUIRED" | "UNAVAILABLE" | "NEEDS_CLARIFICATION" | null = null;
  let questions: string[] = [];
  if (task === "CHECK_STOCK") {
    if (!inventory || !fresh(inventory.checkedAt, now)) {
      status = "INVENTORY_REFRESH_REQUIRED";
      summary = inventory ? "The recorded stock is stale. Refresh it before quoting." : "No stock record was supplied for this product.";
    } else if (inventory.availableQuantity === 0) {
      status = "UNAVAILABLE";
      summary = "The current inventory record reports zero packages.";
    } else if (requestedQuantity && typeof inventory.unitsPerPackage === "number" && typeof inventory.availableQuantity === "number") {
      const packages = Math.ceil(requestedQuantity / inventory.unitsPerPackage);
      if (packages > inventory.availableQuantity) {
        status = "UNAVAILABLE";
        summary = `The recorded stock cannot cover ${requestedQuantity} requested units.`;
      } else summary = `${requestedQuantity} requested units need ${packages} package(s). The recorded stock covers that quantity; fitment has not been checked.`;
    } else summary = "The dataset contains a current inventory record. This check does not establish fitment or quote readiness.";
  } else if (!Number.isInteger(vehicle?.year)) {
    status = "NEEDS_CLARIFICATION";
    questions = ["What is the vehicle production year?"];
    summary = "The model year is needed to check the application range.";
  } else if (structured?.status === "INCOMPATIBLE" || structured?.status === "CONFLICTING") {
    status = "UNSUPPORTED";
    summary = structured.status === "INCOMPATIBLE" ? "A reviewed application explicitly excludes this vehicle or configuration."
      : "The application records conflict. Specialist review is required.";
  } else if (!matches.length || (!compatible.length && configuration && structured?.status !== "CONDITIONAL")) {
    status = "UNSUPPORTED";
    summary = "The selected dataset does not support this product for the supplied vehicle and configuration.";
  } else if (!compatible.length) {
    status = "NEEDS_CLARIFICATION";
    const conditions = [...new Set(matches.map((row) => row.requiredConfiguration).filter((value): value is string => typeof value === "string"))];
    questions = structured?.conditions.length ? structured.conditions.map((condition) => `Can the customer confirm this requirement: ${condition}?`) : conditions.length === 1 ? [`Can the customer confirm this configuration: ${conditions[0]}?`] : ["Which of the listed configurations does the vehicle have?"];
    summary = "The vehicle matches an application, but its configuration condition still needs confirmation.";
  } else summary = "The dataset supports fitment for the supplied vehicle and configuration.";
  const evidence = (compatible.length ? compatible : matches).map((row) => ({
    productReference, evidenceReference: String(row.evidenceReference), requiredConfiguration: row.requiredConfiguration,
  }));
  return {
    task, summary,
    cases: [{ status, productReference, evidenceReferences: evidence.map((row) => row.evidenceReference), questions, reasons: [] }],
    qualification: { ...(structured ? { fitmentStatus: structured.status } : {}), requestedQuantity: requestedQuantity ?? null, configuration: task === "CHECK_FITMENT" ? configuration ?? null : null, stock, applications: evidence, proposedAction: null, fitmentSupported: task === "CHECK_FITMENT" && compatible.length > 0 },
  };
}

export function followUpFromSnapshot(message: string, snapshot: unknown, explanation: unknown) {
  const previous = isObject(snapshot) ? snapshot : {};
  const decision = Array.isArray(previous.cases) && isObject(previous.cases[0]) ? previous.cases[0] : {};
  const qualification = isObject(previous.qualification) ? previous.qualification : null;
  const stock = isObject(qualification?.stock) ? qualification.stock : null;
  const draft = isObject(qualification?.proposedAction) ? qualification.proposedAction : null;
  let summary = "I can explain the saved result or its package and stock details. To check another part, use New conversation.";
  if (/\b(compare|alternatives?)\b/i.test(message)) {
    const records = Array.isArray(qualification?.applications) ? qualification.applications : [];
    const products = [...new Set(records.flatMap((row) => isObject(row) && typeof row.productReference === "string" ? [row.productReference] : []))];
    summary = products.length > 1 ? `The saved application evidence includes ${products.join(", ")}. Review the conditions in Evidence before choosing.`
      : "The saved result does not contain multiple supported product options to compare.";
  } else if (/\b(stock|quantity|packages?|units|available|price|delivery)\b/i.test(message)) {
    summary = draft ? `The saved draft needs ${draft.quantity} package(s) for ${draft.requestedUnits} requested unit(s). Human approval is required.`
      : stock ? "The result shows the recorded stock and package size. An inventory record does not establish fitment or reserve stock."
        : "No package or inventory record was saved for this result.";
  } else if (/\b(explain|why|how|evidence|condition|fitment|fit|source)\b/i.test(message)) {
    const reasons = Array.isArray(decision.reasons) ? decision.reasons.filter((reason): reason is string => typeof reason === "string") : [];
    summary = reasons.join(" ") || (typeof previous.basisSummary === "string" ? previous.basisSummary : typeof previous.summary === "string" ? previous.summary : typeof explanation === "string" ? explanation : "There is no saved explanation for this result.");
  }
  return {
    task: typeof previous.task === "string" ? previous.task : "FIND_PART",
    summary, basisSummary: typeof previous.basisSummary === "string" ? previous.basisSummary : typeof previous.summary === "string" ? previous.summary : explanation,
    cases: [{ ...decision, id: undefined, status: null, questions: [], reasons: [] }],
    qualification,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
