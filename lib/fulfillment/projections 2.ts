import type { PartnerDecisionInput } from "./types";

const PARTNER_SCOPED_DENYLIST = new Set([
  "decisionTokenUrl", "acceptUrl", "declineUrl", "platformFee", "platformCommission",
  "expectedPlatformFee", "expectedPartnerCommission", "collectedAmount", "refundableAmount",
  "payoutStatus", "paymentStatus", "internalNotes", "adminNotes",
]);

const OWNER_SCOPED_DENYLIST = new Set([
  "buyerEmail", "customerEmail", "dealerEmail", "carrierEmail", "shopEmail",
  "transporterEmail", "decisionTokenUrl", "acceptUrl", "declineUrl", "contactPhone",
  "buyerPhone", "customerPhone",
]);

export function sanitizePartnerScopedData(value: unknown): unknown {
  return sanitizeValue(value, PARTNER_SCOPED_DENYLIST);
}

export function sanitizeScopedDataForOwner(scope: Record<string, unknown>): Record<string, unknown> {
  return sanitizeValue(scope, OWNER_SCOPED_DENYLIST) as Record<string, unknown>;
}

function sanitizeValue(value: unknown, blockedKeys: Set<string>): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, blockedKeys));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !blockedKeys.has(key))
      .map(([key, nested]) => [key, sanitizeValue(nested, blockedKeys)]),
  );
}

export function sanitizePartnerDecisionAuditContext(auditContext: PartnerDecisionInput["auditContext"]) {
  if (!auditContext) return null;
  return {
    requestMethod: truncateAuditValue(auditContext.requestMethod, 16),
    routePath: truncateAuditValue(auditContext.routePath, 240),
    ipAddress: truncateAuditValue(auditContext.ipAddress, 80),
    userAgent: truncateAuditValue(auditContext.userAgent, 400),
    referer: truncateAuditValue(auditContext.referer, 400),
    contentType: truncateAuditValue(auditContext.contentType, 160),
    submittedVia: auditContext.submittedVia || "SERVICE",
  };
}

function truncateAuditValue(value: string | undefined, maxLength: number) {
  return value ? value.slice(0, maxLength) : null;
}

export function getNextStepsForStatus(status: string): string[] {
  switch (status) {
    case "DRAFT": return ["Complete missing buyer parameters", "Submit request to partner network"];
    case "SENT": return ["Awaiting partner access", "Refined notification sent to fulfillment partner"];
    case "VIEWED": return ["Partner is reviewing package terms", "Awaiting formal partner decision"];
    case "ACCEPTED": return ["Partner decision confirmed", "Deposit authorization hold captured", "Final ownership fulfillment documents generated"];
    case "DECLINED": return ["Partner declined request", "Deposit authorization hold released", "Select alternative partner or refine request terms"];
    case "COMPLETED": return ["Fulfillment completed", "Vehicle added to owner garage profile"];
    default: return ["Track fulfillment status in dashboard"];
  }
}

export function sanitizeUserFacingEvents<T extends {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  actorType: string;
  createdAt: Date;
}>(events: T[]) {
  return events.map(({ id, previousStatus, newStatus, actorType, createdAt }) => ({
    id, previousStatus, newStatus, actorType, createdAt,
  }));
}
