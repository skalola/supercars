export const RECOVERY_AGENT_TOOLS = ["RESOLVE_VEHICLE", "CHECK_APPLICATION", "CHECK_INVENTORY"] as const;
export type RecoveryAgentTool = typeof RECOVERY_AGENT_TOOLS[number];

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
  if (!Array.isArray(toolPlan) || toolPlan.length > RECOVERY_AGENT_TOOLS.length || toolPlan.some((item) => !RECOVERY_AGENT_TOOLS.includes(item as RecoveryAgentTool))) return null;
  if (!boundedStrings(evidenceReferences, 20, 160) || !boundedStrings(unresolvedConditions, 10, 240)) return null;
  if (typeof value.explanation !== "string" || !value.explanation.trim() || value.explanation.length > 600) return null;
  return { requestedComponent: component === null ? null : component.trim(), position: position === null ? null : position.trim(), quantity: quantity === null ? null : Number(quantity), currentConfiguration: currentConfiguration === null ? null : currentConfiguration.trim(), qualifiers: qualifiers.map((item) => String(item).trim()), toolPlan: [...new Set(toolPlan)] as RecoveryAgentTool[], evidenceReferences: evidenceReferences.map((item) => item.trim()), unresolvedConditions: unresolvedConditions.map((item) => item.trim()), explanation: value.explanation.trim() };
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
