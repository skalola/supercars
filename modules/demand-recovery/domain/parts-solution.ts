import { explicitProductConfiguration } from "./adviser-intent";
import { evaluateSolutionFitment, same, type SolutionVehicle } from "./parts-fitment";
import { fresh } from "./recovery-case-planner";

type RecordRow = Record<string, unknown>;
type Application = RecordRow & { productReference: string; component: string; evidenceReference: string };
type Preference = "OEM" | "AFTERMARKET" | "LOWEST_PRICE";
type RequirementInput = {
  component: string;
  quantity?: number;
  selection?: string;
  excluded?: boolean;
  relationship?: "REQUIRED" | "OPTIONAL" | "CONDITIONAL";
  relationshipEvidence?: string;
  linkedProduct?: string;
};

export type SolutionContext = {
  vehicle: SolutionVehicle;
  configuration?: string;
  requests: RequirementInput[];
  preference?: Preference;
};
export type PartsSolution = ReturnType<typeof buildPartsSolution> & {
  draftQuote?: { state: "REVIEW_REQUIRED"; text: string };
};

function row(value: unknown): value is RecordRow {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const boundedInteger = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
function normalizeComponent(value: string) {
  return normalize(value)
    .replace(/\b(?:brake )?discs?\b/g, "brake rotor")
    .replace(/\b(pad|rotor|plug|filter)s\b/g, "$1")
    .replace(/\b(?:engine )?(?:air )?intake (?:filter )?elements?\b/g, "engine air filter");
}

const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

function applications(records: readonly unknown[]) {
  return records.filter((entry): entry is Application => row(entry) && entry.kind === "APPLICATION"
    && typeof entry.component === "string" && typeof entry.productReference === "string" && typeof entry.evidenceReference === "string");
}

function quantity(raw: string | undefined) {
  if (!raw) return undefined;
  const value = /^\d+$/.test(raw) ? Number(raw) : words.indexOf(raw);
  return boundedInteger(value, 1, 100) ? value : undefined;
}

function componentNames(message: string, catalog: Application[]) {
  const text = normalizeComponent(message);
  const position = [...new Set(text.match(/\b(?:front|rear)\b/g) ?? [])];
  const names = [...new Set(catalog.map(({ component }) => component))];
  return names.filter((name) => {
    const full = normalizeComponent(name);
    const side = full.match(/^(front|rear) /)?.[1];
    if (side && position.length === 1 && position[0] !== side) return false;
    if ([full, full + "s", full + "es"].some((term) => ` ${text} `.includes(` ${term} `))) return true;
    // An abbreviated name is safe only when its axle is explicit.
    return Boolean(side && position.length === 1 && [full.replace(/^(front|rear) /, ""), full.replace(/^(front|rear) brake /, "")]
      .some((name) => ` ${text} `.includes(` ${name} `)));
  }).slice(0, 6);
}

function sameVehicle(row: Application, vehicle: SolutionVehicle) {
  return same(row.make, vehicle.make) && same(row.model, vehicle.model);
}

export function evaluateCommerce(records: readonly unknown[], reference: string, units: number | undefined, now: Date) {
  const entries = records.filter((entry): entry is RecordRow => row(entry) && entry.kind === "INVENTORY" && entry.productReference === reference);
  const timestamps = entries.filter((entry) => typeof entry.checkedAt === "string" && Number.isFinite(Date.parse(entry.checkedAt)));
  timestamps.sort((a, b) => Date.parse(String(b.checkedAt)) - Date.parse(String(a.checkedAt)));
  const inventory = timestamps[0];
  const checkedAt = typeof inventory?.checkedAt === "string" ? inventory.checkedAt : null;
  const conflict = timestamps.slice(1).some((entry) => entry.checkedAt === checkedAt &&
    ["availableQuantity", "unitsPerPackage", "unitPriceMinor", "currency"].some((field) => entry[field] !== inventory[field]));
  const packagesAvailable = !conflict && boundedInteger(inventory?.availableQuantity, 0, 1_000_000) ? inventory.availableQuantity : null;
  const unitsPerPackage = !conflict && boundedInteger(inventory?.unitsPerPackage, 1, 100) ? inventory.unitsPerPackage : null;
  const packagesNeeded = units && unitsPerPackage ? Math.ceil(units / unitsPerPackage) : null;
  const packagePriceMinor = !conflict && boundedInteger(inventory?.unitPriceMinor, 0, 100_000_000) ? inventory.unitPriceMinor : null;
  const currency = !conflict && typeof inventory?.currency === "string" && /^[A-Z]{3}$/.test(inventory.currency) ? inventory.currency : null;
  const availability = conflict ? "CONFLICTING" : packagesAvailable === null ? "UNKNOWN" : (!fresh(checkedAt, now) || (checkedAt && Date.parse(checkedAt) > now.getTime())) ? "STALE"
    : packagesAvailable === 0 || (packagesNeeded !== null && packagesNeeded > packagesAvailable) ? "INSUFFICIENT" : "RECORDED";
  return { availability, checkedAt, packagesAvailable, unitsPerPackage, packagesNeeded, packagePriceMinor, currency,
    linePriceMinor: availability === "RECORDED" && packagesNeeded !== null && packagePriceMinor !== null && currency ? packagesNeeded * packagePriceMinor : null } as const;
}

export function catalogComponentRequests(message: string, records: readonly unknown[]) {
  const names = componentNames(message, applications(records));
  const plain = normalizeComponent(message);
  return names.map((component) => {
    const label = normalizeComponent(component).replace(/^(front|rear) /, "(?:$1 )?");
    const units = plain.match(new RegExp(`\\b(\\d{1,3}|${words.slice(1).join("|")}) (?:replacement )?${label}(?:es|s)?\\b`))?.[1];
    return { component, quantity: quantity(units) };
  });
}

export function interpretSolutionRequest(message: string, records: readonly unknown[], vehicle: SolutionVehicle): SolutionContext | null {
  const catalog = applications(records);
  const requests = catalogComponentRequests(message, catalog);
  if (!requests.length || !vehicle.make || !vehicle.model) return null;
  const configuration = !/\b(?:not|without|uncertain|unknown)\b/i.test(message)
    ? catalog.filter((entry) => sameVehicle(entry, vehicle)).map((entry) => explicitProductConfiguration(message, [entry], entry.productReference)).find(Boolean)
    : undefined;
  return { vehicle, requests, configuration, preference: readPreference(message) };
}

function readPreference(message: string): Preference | undefined {
  if (/\b(?:oem only|use oem)\b/i.test(message)) return "OEM";
  if (/\b(?:aftermarket only|aftermarket alternative|use aftermarket)\b/i.test(message)) return "AFTERMARKET";
  if (/\b(?:cheaper|cheapest|lowest price)\b/i.test(message)) return "LOWEST_PRICE";
}

export function buildPartsSolution(context: SolutionContext, records: readonly unknown[], revision: string, now = new Date()) {
  const catalog = applications(records);
  const requirements = context.requests.map((request) => {
    const options = catalog.filter((entry) => same(entry.component, request.component))
      .filter((entry) => sameVehicle(entry, context.vehicle))
      .filter((entry) => !request.linkedProduct || request.linkedProduct === entry.productReference);
    const candidates = [...new Map(options.map((entry) => [entry.productReference, entry])).values()].slice(0, 12).map((entry) => ({
      reference: entry.productReference,
      name: typeof entry.productName === "string" ? entry.productName : null,
      brand: typeof entry.productBrand === "string" ? entry.productBrand : null,
      productType: typeof entry.productType === "string" ? entry.productType : null,
      fitment: evaluateSolutionFitment(options.filter((item) => item.productReference === entry.productReference), context.vehicle, context.configuration),
      commerce: evaluateCommerce(records, entry.productReference, request.quantity, now),
    }));
    let eligible = candidates.filter(({ fitment }) => fitment.status === "SUPPORTED");
    if (context.preference === "OEM" || context.preference === "AFTERMARKET") {
      eligible = eligible.filter(({ productType }) => productType && normalize(productType).split(" ")[0] === context.preference?.toLowerCase());
    }
    const comparable = eligible.every(({ commerce }) => commerce.linePriceMinor !== null)
      && new Set(eligible.map(({ commerce }) => commerce.currency)).size === 1;
    if (context.preference === "LOWEST_PRICE" && comparable) {
      eligible = [...eligible].sort((a, b) => a.commerce.linePriceMinor! - b.commerce.linePriceMinor!);
    }
    const selected = request.excluded ? null : request.selection ? eligible.find(({ reference }) => reference === request.selection) ?? null
      : eligible.length === 1 ? eligible[0]
      : context.preference === "LOWEST_PRICE" && comparable &&
        eligible[0]?.commerce.linePriceMinor !== eligible[1]?.commerce.linePriceMinor ? eligible[0] ?? null : null;
    return { component: request.component, requiredUnits: request.quantity ?? null, excluded: request.excluded === true,
      relationship: request.relationship ?? "REQUESTED", relationshipEvidence: request.relationshipEvidence ?? null,
      candidates, selected: selected?.reference ?? null };
  });
  const lines = requirements.flatMap((requirement) => {
    const candidate = requirement.candidates.find(({ reference }) => reference === requirement.selected);
    if (!candidate || !requirement.requiredUnits || candidate.commerce.availability !== "RECORDED" || !candidate.commerce.packagesNeeded) return [];
    return [{ component: requirement.component, reference: candidate.reference, units: requirement.requiredUnits, revision,
      fitment: candidate.fitment, ...candidate.commerce }];
  });
  // A reference can be selected more than once across independently evaluated requirements.
  // Without an aggregate stock reservation, keep such a basket incomplete if summed demand exceeds recorded stock.
  const overallocated = lines.some((line) => lines.filter(({ reference }) => reference === line.reference)
    .reduce((sum, item) => sum + (item.packagesNeeded ?? 0), 0) > (line.packagesAvailable ?? 0));
  const required = requirements.filter(({ excluded, relationship }) => !excluded && relationship !== "OPTIONAL");
  const complete = !overallocated && required.length > 0 && required.every(({ component }) => lines.some((line) => line.component === component));
  const currencies = new Set(lines.map(({ currency }) => currency));
  const total = complete && currencies.size === 1 && lines.every(({ linePriceMinor }) => linePriceMinor !== null)
    ? { amountMinor: lines.reduce((sum, line) => sum + (line.linePriceMinor ?? 0), 0), currency: lines[0].currency! } : null;
  const conditions = [...new Set(required.filter(({ candidates }) => !candidates.some(({ fitment }) => fitment.status === "SUPPORTED"))
    .flatMap(({ candidates }) => candidates.flatMap(({ fitment }) => fitment.conditions)))];
  const condition = conditions.length === 1 ? conditions[0] : null;
  const qualifier = condition?.match(/^(trim|engine|transmission): (.+)$/);
  const clarification = condition ? {
    type: qualifier ? "CONFIRM_VEHICLE_QUALIFIER" as const : "CONFIRM_CONFIGURATION" as const,
    choices: [condition],
  } : null;
  const summary = complete ? "The proposed basket is ready for review."
    : clarification ? "Confirm the documented vehicle detail to check these parts."
    : required.some(({ candidates }) => candidates.some(({ fitment }) => fitment.status === "SUPPORTED"))
      ? "Here are the supported parts. Choose an alternative or confirm quantities where needed."
      : "The available evidence is insufficient to confirm these parts.";
  return { version: "1.0" as const, revision, vehicle: context.vehicle, summary, requirements, clarification,
    nextActions: ["VIEW_EVIDENCE", ...(complete && total ? ["PREPARE_DRAFT_QUOTE"] : [])],
    basket: lines.length ? { state: complete ? "REVIEWABLE" as const : "PARTIAL" as const, lines, total } : null };
}

export function expandSolutionContext(context: SolutionContext, records: readonly unknown[], revision: string) {
  const catalog = applications(records);
  const current = context.requests.filter(({ relationship }) => !relationship);
  const primary = buildPartsSolution({ ...context, requests: current }, records, revision).requirements;
  const expanded = [...current];
  for (const requirement of primary) {
    if (!requirement.selected || !requirement.requiredUnits) continue;
    const selected = requirement.candidates.find(({ reference }) => reference === requirement.selected);
    if (!selected) continue;
    for (const application of catalog) {
      if (application.productReference !== selected.reference || !selected.fitment.evidence.includes(application.evidenceReference)) continue;
      if (typeof application.companionReference !== "string" || !["REQUIRED", "OPTIONAL", "CONDITIONAL"].includes(String(application.companionRelationship))) continue;
      const companion = catalog.find((item) => item.productReference === application.companionReference && sameVehicle(item, context.vehicle));
      if (!companion || expanded.some(({ component }) => same(component, companion.component)) || expanded.length >= 6) continue;
      const saved = context.requests.find(({ component, linkedProduct }) => same(component, companion.component) && linkedProduct === companion.productReference);
      expanded.push({
        ...saved, component: companion.component, linkedProduct: companion.productReference, relationshipEvidence: application.evidenceReference,
        relationship: application.companionRelationship as "REQUIRED" | "OPTIONAL" | "CONDITIONAL",
      });
    }
  }
  return { ...context, requests: expanded };
}

export function reviseSolutionContext(message: string, context: SolutionContext, records: readonly unknown[], clarification?: string) {
  const clean = message.trim().replace(/[.!?]$/, "");
  if (clarification && same(clean, clarification)) {
    const qualifier = clarification.match(/^(trim|engine|transmission): (.+)$/);
    if (!qualifier) return { ...context, configuration: clarification };
    const field = qualifier[1] === "trim" ? "vehicleVariant" : qualifier[1];
    return { ...context, vehicle: { ...context.vehicle, [field]: qualifier[2] } };
  }
  if (/^(?:not sure|unknown)$/i.test(clean)) return context;
  const preference = readPreference(clean);
  if (preference) return { ...context, preference, requests: context.requests.map((request) => ({ ...request, selection: undefined })) };
  const names = componentNames(clean, applications(records));
  const targeted = names.length === 1 ? names[0] : context.requests.length === 1 && !names.length ? context.requests[0].component : null;
  const units = quantity(normalize(clean).match(/\b(?:quantity to|change to|set to|change the quantity to|do we have|do you have) (\w+)/)?.[1]);
  if (units && targeted) return { ...context, requests: context.requests.map((request) => request.component === targeted ? { ...request, quantity: units } : request) };
  const catalog = applications(records);
  const referenceText = clean.replace(/^use\s+/i, "");
  const references = [...new Set(catalog.map(({ productReference }) => productReference))]
    .filter((reference) => reference.toLowerCase() === referenceText.toLowerCase());
  const exactReference = references.includes(referenceText) ? referenceText : references.length === 1 ? references[0] : undefined;
  const requestedRef = exactReference ? catalog.find(({ productReference }) => productReference === exactReference) : undefined;
  if (requestedRef) {
    const requirement = context.requests.find(({ component }) => same(component, requestedRef.component));
    const applicable = catalog.filter((item) => item.productReference === requestedRef.productReference && same(item.component, requestedRef.component));
    const valid = evaluateSolutionFitment(applicable, context.vehicle, context.configuration).status === "SUPPORTED";
    const productType = typeof requestedRef.productType === "string" ? normalize(requestedRef.productType).split(" ")[0] : null;
    const allowedPreference = !context.preference || context.preference === "LOWEST_PRICE" || productType === context.preference.toLowerCase();
    if (requirement && valid && allowedPreference && (!requirement.linkedProduct || requirement.linkedProduct === requestedRef.productReference)) {
      return { ...context, requests: context.requests.map((request) => request === requirement ? { ...request, selection: requestedRef.productReference, excluded: false } : request) };
    }
    return null;
  }
  const owned = /^(?:i\s+)?already (?:have|own)\b/i.test(clean);
  if (targeted && (owned || /^remove\b/i.test(clean))) {
    const requirement = context.requests.find(({ component }) => component === targeted);
    if (requirement && (owned || requirement.relationship === "OPTIONAL")) {
      return { ...context, requests: context.requests.map((request) => request === requirement ? { ...request, excluded: true } : request) };
    }
    return null;
  }
  if (/^add\b/i.test(clean)) {
    const added = interpretSolutionRequest(clean, records, context.vehicle);
    if (added) return { ...context, requests: [...context.requests, ...added.requests.filter(({ component }) => !context.requests.some((item) => item.component === component))].slice(0, 6) };
  }
  return null;
}
