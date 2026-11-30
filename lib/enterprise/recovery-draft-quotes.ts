import "server-only";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { prepareInternalDraftQuote } from "@/modules/demand-recovery/domain/internal-draft-quote";
import { resolveDraftStatus, type DraftDecision } from "@/modules/demand-recovery/domain/draft-lifecycle";

export async function createInternalRecoveryDraft(input: { organizationId: string; recoveryCaseId: string; actorUserId: string }, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.enterpriseRecoveryDraftQuote.findUnique({ where: { recoveryCaseId: input.recoveryCaseId }, select: draftSelect });
    if (existing) {
      if (existing.organizationId !== input.organizationId) throw Object.assign(new Error("Recovery case not found."), { code: "CASE_NOT_FOUND" });
      return { draft: existing, duplicate: true };
    }
    const recoveryCase = await tx.enterpriseRecoveryCase.findFirst({
      where: { id: input.recoveryCaseId, organizationId: input.organizationId },
      select: { id: true, status: true, productReference: true, evidenceReferences: true, proposedAction: true, approvals: { where: { decision: "APPROVED", executionStatus: "BLOCKED" }, orderBy: { occurredAt: "desc" }, take: 1, select: { id: true, actionFingerprint: true } } },
    });
    if (!recoveryCase) throw Object.assign(new Error("Recovery case not found."), { code: "CASE_NOT_FOUND" });
    const approval = recoveryCase.approvals[0];
    if (recoveryCase.status !== "APPROVED" || !approval || approval.actionFingerprint !== fingerprint(recoveryCase.proposedAction)) throw Object.assign(new Error("Current proposed action has not been approved."), { code: "CURRENT_APPROVAL_REQUIRED" });
    const prepared = prepareInternalDraftQuote(recoveryCase.productReference, recoveryCase.evidenceReferences, recoveryCase.proposedAction, now);
    if (!prepared) throw Object.assign(new Error("Price or inventory evidence is missing or stale."), { code: "DRAFT_REVALIDATION_FAILED" });
    const draft = await tx.enterpriseRecoveryDraftQuote.create({
      data: { organizationId: input.organizationId, recoveryCaseId: recoveryCase.id, createdById: input.actorUserId, approvalId: approval.id, ...prepared, status: "INTERNAL_DRAFT", executionStatus: "BLOCKED" },
      select: draftSelect,
    });
    await tx.enterpriseAuditEvent.create({
      data: { organizationId: input.organizationId, actorUserId: input.actorUserId, method: "POST", route: `/api/account/enterprise-recovery-cases/${input.recoveryCaseId}/draft`, resource: "RECOVERY_DRAFT_QUOTE", requiredScope: "recovery-case:draft", outcome: "CREATED", status: 201, context: { recoveryCaseId: input.recoveryCaseId, draftId: draft.id, executionStatus: "BLOCKED" } },
      select: { id: true },
    });
    return { draft, duplicate: false };
  });
}

export async function decideInternalRecoveryDraft(input: { organizationId: string; recoveryCaseId: string; actorUserId: string; idempotencyKey: string; decision: DraftDecision; rationale: string | null }, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const replay = await tx.enterpriseRecoveryDraftDecision.findUnique({ where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } }, select: decisionSelect });
    if (replay) {
      if (replay.decision !== input.decision) throw Object.assign(new Error("Idempotency key was reused for another decision."), { code: "IDEMPOTENCY_CONFLICT" });
      return { decision: replay, duplicate: true };
    }
    const draft = await tx.enterpriseRecoveryDraftQuote.findFirst({ where: { recoveryCaseId: input.recoveryCaseId, organizationId: input.organizationId }, select: { id: true, status: true, expiresAt: true, executionStatus: true } });
    if (!draft) throw Object.assign(new Error("Internal draft not found."), { code: "DRAFT_NOT_FOUND" });
    const currentStatus = resolveDraftStatus(draft.status, draft.expiresAt, now);
    if (currentStatus === "EXPIRED") {
      throw Object.assign(new Error("Internal draft has expired."), { code: "DRAFT_EXPIRED" });
    }
    if (draft.executionStatus !== "BLOCKED" || (input.decision === "AUTHORIZE_RELEASE" && currentStatus !== "INTERNAL_DRAFT") || (input.decision === "CANCEL" && !["INTERNAL_DRAFT", "RELEASE_AUTHORIZED"].includes(currentStatus))) throw Object.assign(new Error("Draft decision is not allowed in its current state."), { code: "DRAFT_DECISION_CONFLICT" });
    const nextStatus = input.decision === "AUTHORIZE_RELEASE" ? "RELEASE_AUTHORIZED" : "CANCELLED";
    const decision = await tx.enterpriseRecoveryDraftDecision.create({ data: { organizationId: input.organizationId, draftQuoteId: draft.id, actorUserId: input.actorUserId, idempotencyKey: input.idempotencyKey, decision: input.decision, rationale: input.rationale, executionStatus: "BLOCKED" }, select: decisionSelect });
    await tx.enterpriseRecoveryDraftQuote.update({ where: { id: draft.id }, data: { status: nextStatus, executionStatus: "BLOCKED" }, select: { id: true } });
    await tx.enterpriseAuditEvent.create({ data: { organizationId: input.organizationId, actorUserId: input.actorUserId, method: "POST", route: `/api/account/enterprise-recovery-cases/${input.recoveryCaseId}/draft-decision`, resource: "RECOVERY_DRAFT_QUOTE", requiredScope: "recovery-case:release-authorize", outcome: input.decision, status: 200, context: { recoveryCaseId: input.recoveryCaseId, draftId: draft.id, decisionId: decision.id, externalDelivery: "DISABLED", executionStatus: "BLOCKED" } }, select: { id: true } });
    return { decision, duplicate: false };
  });
}

const draftSelect = { id: true, organizationId: true, recoveryCaseId: true, productReference: true, quantity: true, unitPriceMinor: true, currency: true, deliveryDays: true, expiresAt: true, status: true, executionStatus: true, createdAt: true } as const;
const decisionSelect = { id: true, draftQuoteId: true, decision: true, executionStatus: true, occurredAt: true } as const;

function fingerprint(value: unknown) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
