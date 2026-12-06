import type { MechanicCapability } from "@/modules/mechanic-intelligence/domain/assistant-profiles";

export const recoveryToolRegistry = {
  RESOLVE_VEHICLE: {
    capability: "RESOLVE_VEHICLE", purpose: "Identify the vehicle",
    requires: "Supplied make and model, or a VIN resolved by the authorized server resolver",
    fields: ["externalId", "make", "model", "year"],
  },
  CHECK_APPLICATION: {
    capability: "CHECK_FITMENT", purpose: "Read matching application evidence",
    requires: "Component and vehicle make/model; unresolved fitment conditions remain binding",
    fields: ["kind", "externalId", "productReference", "component", "make", "model", "yearStart", "yearEnd", "requiredConfiguration", "supersedesProductReference", "evidenceReference"],
  },
  CHECK_INVENTORY: {
    capability: "CHECK_STOCK", purpose: "Read stock for matching application references",
    requires: "At least one product reference from matching application records",
    fields: ["kind", "externalId", "productReference", "availableQuantity", "unitsPerPackage", "checkedAt", "deliveryDays", "unitPriceMinor", "currency"],
  },
} as const satisfies Record<string, { capability: MechanicCapability; purpose: string; requires: string; fields: readonly string[] }>;

export type RecoveryAgentTool = keyof typeof recoveryToolRegistry;
export const RECOVERY_AGENT_TOOLS = Object.keys(recoveryToolRegistry) as RecoveryAgentTool[];
export const recoveryToolContract = {
  version: 1,
  audience: "PARTS_RETAILER",
  statuses: ["MATCHED", "NO_MATCH", "MISSING_PREREQUISITE"] as const,
  access: "Read-only, authorized source records. No transaction or fitment approval.",
  maxRecords: 25,
  maxEvidenceReferences: 20,
} as const;

export function validRecoveryToolPlan(value: unknown, maxSteps = RECOVERY_AGENT_TOOLS.length): value is RecoveryAgentTool[] {
  return Array.isArray(value) && value.length > 0 && value.length <= Math.min(maxSteps, RECOVERY_AGENT_TOOLS.length)
    && new Set(value).size === value.length
    && value.every((item) => typeof item === "string" && Object.hasOwn(recoveryToolRegistry, item));
}

export function explicitEngineAirFilter(enquiry: string): string | null {
  // Keep this fallback narrow: a cabin filter or a comparison is not an engine filter request.
  const request = enquiry.split(/\r?\n/)[0];
  return /^(?:i\s+(?:need|want|am looking for)|looking for)\s+(?:an?\s+)?(?:replacement\s+)?engine air filters?(?=\s+for\b|[.!]?\s*$)/i.test(request.trim())
    ? "engine air filter"
    : null;
}

export type RecoveryAgentInterpretation = {
  requestedComponent: string | null;
  position: string | null;
  quantity: number | null;
  currentConfiguration: string | null;
  qualifiers: string[];
  toolPlan: RecoveryAgentTool[];
  evidenceReferences: string[];
  unresolvedConditions: string[];
  explanation: string;
};

export function validateAgentInterpretation(value: unknown): RecoveryAgentInterpretation | null {
  if (!isRecord(value)) return null;
  const component = value.requestedComponent;
  const position = value.position;
  const quantity = value.quantity;
  const currentConfiguration = value.currentConfiguration;
  const qualifiers = value.qualifiers;
  const toolPlan = value.toolPlan;
  const evidenceReferences = value.evidenceReferences;
  const unresolvedConditions = value.unresolvedConditions;
  if (!(component === null || (typeof component === "string" && component.trim() && component.length <= 160))) return null;
  if (!(position === null || (typeof position === "string" && position.trim() && position.length <= 80))) return null;
  if (!(quantity === null || (Number.isInteger(quantity) && Number(quantity) >= 1 && Number(quantity) <= 100))) return null;
  if (!(currentConfiguration === null || (typeof currentConfiguration === "string" && currentConfiguration.trim() && currentConfiguration.length <= 300))) return null;
  if (!Array.isArray(qualifiers) || qualifiers.length > 10 || qualifiers.some((item) => typeof item !== "string" || !item.trim() || item.length > 160)) return null;
  if (!validRecoveryToolPlan(toolPlan)) return null;
  if (!boundedStrings(evidenceReferences, 20, 160) || !boundedStrings(unresolvedConditions, 10, 240)) return null;
  if (typeof value.explanation !== "string" || !value.explanation.trim() || value.explanation.length > 600) return null;
  return { requestedComponent: component === null ? null : component.trim(), position: position === null ? null : position.trim(), quantity: quantity === null ? null : Number(quantity), currentConfiguration: currentConfiguration === null ? null : currentConfiguration.trim(), qualifiers: qualifiers.map((item) => String(item).trim()), toolPlan: [...toolPlan], evidenceReferences: evidenceReferences.map((item) => item.trim()), unresolvedConditions: unresolvedConditions.map((item) => item.trim()), explanation: value.explanation.trim() };
}

export function parseAgentInterpretation(text: string, allowedEvidence: ReadonlySet<string>) {
  let value: unknown;
  try { value = JSON.parse(text); } catch { return null; }
  const interpretation = validateAgentInterpretation(value);
  return interpretation && interpretation.evidenceReferences.every((reference) => allowedEvidence.has(reference)) ? interpretation : null;
}

function boundedStrings(value: unknown, maxItems: number, maxLength: number): value is string[] { return Array.isArray(value) && value.length <= maxItems && value.every((item) => typeof item === "string" && Boolean(item.trim()) && item.length <= maxLength); }

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
