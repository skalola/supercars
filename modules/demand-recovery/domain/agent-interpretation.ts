export const RECOVERY_AGENT_TOOLS = ["RESOLVE_VEHICLE", "CHECK_APPLICATION", "CHECK_INVENTORY"] as const;
export type RecoveryAgentTool = typeof RECOVERY_AGENT_TOOLS[number];

export type RecoveryAgentInterpretation = {
  requestedComponent: string | null;
  quantity: number | null;
  qualifiers: string[];
  toolPlan: RecoveryAgentTool[];
  explanation: string;
};

export function validateAgentInterpretation(value: unknown): RecoveryAgentInterpretation | null {
  if (!isRecord(value)) return null;
  const component = value.requestedComponent;
  const quantity = value.quantity;
  const qualifiers = value.qualifiers;
  const toolPlan = value.toolPlan;
  if (!(component === null || (typeof component === "string" && component.trim() && component.length <= 160))) return null;
  if (!(quantity === null || (Number.isInteger(quantity) && Number(quantity) >= 1 && Number(quantity) <= 100))) return null;
  if (!Array.isArray(qualifiers) || qualifiers.length > 10 || qualifiers.some((item) => typeof item !== "string" || !item.trim() || item.length > 160)) return null;
  if (!Array.isArray(toolPlan) || toolPlan.length > RECOVERY_AGENT_TOOLS.length || toolPlan.some((item) => !RECOVERY_AGENT_TOOLS.includes(item as RecoveryAgentTool))) return null;
  if (typeof value.explanation !== "string" || !value.explanation.trim() || value.explanation.length > 600) return null;
  return { requestedComponent: component === null ? null : component.trim(), quantity: quantity === null ? null : Number(quantity), qualifiers: qualifiers.map((item) => String(item).trim()), toolPlan: [...new Set(toolPlan)] as RecoveryAgentTool[], explanation: value.explanation.trim() };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
