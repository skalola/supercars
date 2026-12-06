import { catalogComponentRequests } from "./parts-solution";
import { inspectPartsDataset } from "./assistant-inspection";
import type { RecoveryAgentTool } from "./agent-interpretation";

type Row = Record<string, unknown>;
type Purpose = "VEHICLE" | "APPLICATION" | "INVENTORY" | "DRAFT";
type Request = { requestText?: unknown; requestedComponent?: unknown; quantity?: unknown; currentConfiguration?: unknown };
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const contains = (message: string, term: string) => {
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return Boolean(words(term)) && ` ${words(message)} `.includes(` ${words(term)} `);
};

export function partsReadIntent(message: string): Purpose {
  // Only a direct, affirmative request can create a draft. Price, availability,
  // a model-selected tool or a hypothetical purchase cannot grant that authority.
  const directDraft = /^(?:(?:please|can you|could you|would you|i(?:'d| would) like (?:you )?to)\s+)*(?:(?:prepare|create|make|draft|give me|send me) (?:me )?(?:a |an |the |my )?(?:draft )?(?:quote|order)\b|quote (?:me |for )?(?!(?:status|history|number)\b)|(?:place (?:an? |my )?order for|order|buy|purchase)\s+(?!(?:status|history|number)\b))/i;
  const restricts = /\b(?:don't|do not|no|without|before|unless|if|hypothetical(?:ly)?|not yet|not now|only checking|just checking)\b/i;
  if (directDraft.test(message.trim()) && !restricts.test(message)) return "DRAFT";
  if (/\b(?:stock|inventory|available|availability|on hand|supply|enough packages)\b/i.test(message)) return "INVENTORY";
  if (/\b(?:identify|identification|which (?:vehicle|car)|which car|decode|vehicle details|what (?:vehicle|car))\b/i.test(message)
    && !/\b(?:fitment|compatible|application|fits|catalog)\b/i.test(message)) return "VEHICLE";
  return "APPLICATION";
}

export function groundedPartsRequest(input: Request, records: readonly unknown[], extracted: {requestedComponent:string|null; position:string|null; quantity:number|null}) {
  const message = text(input.requestText);
  const purpose = partsReadIntent(message);
  if (purpose === "VEHICLE") return {purpose,requestedComponent:null,quantity:null,position:null};
  const requests = catalogComponentRequests(message, records);
  const explicit = requests.length === 1 ? requests[0] : null;
  const mentioned = extracted.requestedComponent && contains(message, extracted.requestedComponent) ? extracted.requestedComponent : null;
  const requestedComponent = text(input.requestedComponent) || explicit?.component || (requests.length < 2 ? mentioned : null);
  const quantity = Number.isInteger(input.quantity) ? Number(input.quantity) : explicit?.quantity ?? null;
  return {purpose,requestedComponent,quantity,position:extracted.position && contains(message,extracted.position) ? extracted.position : null};
}

export function readOnlyPartsResult(purpose: Exclude<Purpose,"DRAFT">, component: string | null, quantity: number | null,
  vehicle: { make?:string; model?:string; year?:number }, configuration: string | undefined, evidence: Row[], source: readonly unknown[], selected: readonly RecoveryAgentTool[]) {
  const task = purpose === "VEHICLE" ? "RESOLVE_VEHICLE" : purpose === "INVENTORY" ? "CHECK_STOCK" : "CHECK_FITMENT";
  if (purpose === "VEHICLE" && selected.includes("RESOLVE_VEHICLE") && vehicle.make && vehicle.model) {
    return { task,summary:[vehicle.year,vehicle.make,vehicle.model].filter(Boolean).join(" "),cases:[],qualification:{vehicle,proposedAction:null} };
  }
  const kind = purpose === "INVENTORY" ? "INVENTORY" : "APPLICATION";
  const references = new Set(evidence.filter(r=>r.kind === kind && typeof r.productReference === "string").map(r=>String(r.productReference)));
  if (purpose !== "VEHICLE" && component && references.size === 1) {
    const result = inspectPartsDataset({task:purpose === "INVENTORY" ? "CHECK_STOCK" : "CHECK_FITMENT",
      productReference:[...references][0],records:source,vehicle,configuration,requestedQuantity:quantity ?? undefined});
    // An application lookup never authorizes a stock disclosure.
    if (purpose === "APPLICATION") result.qualification.stock = null;
    return result;
  }
  const question = purpose === "VEHICLE" ? "Which vehicle should be identified?" : !component ? "Which component do you need?"
    : references.size > 1 ? "Which product reference should be checked?" : "Can you confirm the product reference or supply an applicable catalog record?";
  return {task,summary:question,cases:[{status:"NEEDS_CLARIFICATION",productReference:null,evidenceReferences:[],questions:[question],reasons:[]}],qualification:{proposedAction:null}};
}
