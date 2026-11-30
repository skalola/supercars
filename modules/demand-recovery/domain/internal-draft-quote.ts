export type InternalDraftQuoteInput = {
  productReference: string;
  evidenceReferences: string[];
  quantity: number;
  unitPriceMinor: number;
  currency: string;
  deliveryDays: number | null;
  inventoryCheckedAt: Date;
  expiresAt: Date;
};

export function prepareInternalDraftQuote(productReference: unknown, evidenceReferences: unknown, proposedAction: unknown, now = new Date()): InternalDraftQuoteInput | null {
  if (!text(productReference) || !Array.isArray(evidenceReferences) || !evidenceReferences.length || !evidenceReferences.every((item) => Boolean(text(item))) || !isRecord(proposedAction)) return null;
  if (proposedAction.type !== "PREPARE_DRAFT_QUOTE" || proposedAction.approval !== "REQUIRED" || proposedAction.execution !== "BLOCKED") return null;
  if (!Number.isInteger(proposedAction.quantity) || Number(proposedAction.quantity) < 1 || Number(proposedAction.quantity) > 100 || !isRecord(proposedAction.price)) return null;
  const amountMinor = proposedAction.price.amountMinor;
  const currency = text(proposedAction.price.currency)?.toUpperCase();
  if (!Number.isInteger(amountMinor) || Number(amountMinor) < 1 || Number(amountMinor) > 2_000_000_000 || !currency || !/^[A-Z]{3}$/.test(currency)) return null;
  const inventoryCheckedAt = typeof proposedAction.inventoryCheckedAt === "string" ? new Date(proposedAction.inventoryCheckedAt) : new Date(Number.NaN);
  if (!Number.isFinite(inventoryCheckedAt.getTime()) || inventoryCheckedAt > now || now.getTime() - inventoryCheckedAt.getTime() > 86_400_000) return null;
  const deliveryDays = proposedAction.deliveryDays === null ? null : Number(proposedAction.deliveryDays);
  if (deliveryDays !== null && (!Number.isInteger(deliveryDays) || deliveryDays < 0 || deliveryDays > 365)) return null;
  return {
    productReference: text(productReference)!, evidenceReferences: evidenceReferences.map((item) => text(item)!), quantity: Number(proposedAction.quantity),
    unitPriceMinor: Number(amountMinor), currency, deliveryDays, inventoryCheckedAt, expiresAt: new Date(inventoryCheckedAt.getTime() + 86_400_000),
  };
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
