import "server-only";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { RecoveryCasePreview } from "@/modules/demand-recovery/domain/recovery-case-planner";

export async function persistRecoveryCases(input: { organizationId: string; actorUserId: string; source: unknown; cases: RecoveryCasePreview[] }) {
  const sourceFingerprint = fingerprint(input.source);
  return prisma.$transaction(input.cases.map((item) => prisma.enterpriseRecoveryCase.upsert({
    where: { organizationId_requestReference: { organizationId: input.organizationId, requestReference: item.requestReference } },
    create: caseData(input, item, sourceFingerprint),
    update: {
      sourceFingerprint,
      status: item.status,
      productReference: item.productReference,
      pilotCohort: item.pilotCohort,
      decisionContext: item.decisionContext,
      evidenceReferences: item.evidenceReferences,
      reasons: item.reasons,
      questions: item.questions,
      proposedAction: jsonOrNull(item.proposedAction),
    },
    select: recoveryCaseSelect,
  })));
}

export async function recordRecoveryApproval(input: { organizationId: string; recoveryCaseId: string; actorUserId: string; decision: "APPROVED" | "REJECTED"; rationale: string | null }) {
  return prisma.$transaction(async (tx) => {
    const recoveryCase = await tx.enterpriseRecoveryCase.findFirst({
      where: { id: input.recoveryCaseId, organizationId: input.organizationId },
      select: { id: true, proposedAction: true, status: true },
    });
    if (!recoveryCase) throw Object.assign(new Error("Recovery case not found."), { code: "CASE_NOT_FOUND" });
    if (recoveryCase.status !== "READY_FOR_APPROVAL" || !recoveryCase.proposedAction) throw Object.assign(new Error("Recovery case is not awaiting approval."), { code: "CASE_NOT_APPROVABLE" });
    const actionFingerprint = fingerprint(recoveryCase.proposedAction);
    const approval = await tx.enterpriseRecoveryApproval.create({
      data: { ...input, actionFingerprint, executionStatus: "BLOCKED" },
      select: { id: true, decision: true, executionStatus: true, occurredAt: true },
    });
    await tx.enterpriseRecoveryCase.update({
      where: { id: recoveryCase.id },
      data: { status: input.decision },
      select: { id: true },
    });
    await tx.enterpriseAuditEvent.create({
      data: {
        organizationId: input.organizationId,
        actorUserId: input.actorUserId,
        method: "POST",
        route: `/api/account/enterprise-recovery-cases/${input.recoveryCaseId}/approval`,
        resource: "RECOVERY_CASE",
        requiredScope: "recovery-case:approve",
        outcome: input.decision,
        status: 200,
        context: { recoveryCaseId: input.recoveryCaseId, approvalId: approval.id, executionStatus: "BLOCKED" },
      },
      select: { id: true },
    });
    return approval;
  });
}

const recoveryCaseSelect = {
  id: true, requestReference: true, status: true, productReference: true, pilotCohort: true, decisionContext: true,
  evidenceReferences: true, reasons: true, questions: true, proposedAction: true, updatedAt: true,
} as const;

function caseData(input: { organizationId: string; actorUserId: string }, item: RecoveryCasePreview, sourceFingerprint: string) {
  return {
    organizationId: input.organizationId,
    createdById: input.actorUserId,
    requestReference: item.requestReference,
    sourceFingerprint,
    status: item.status,
    productReference: item.productReference,
    pilotCohort: item.pilotCohort,
    decisionContext: item.decisionContext,
    evidenceReferences: item.evidenceReferences,
    reasons: item.reasons,
    questions: item.questions,
    ...(item.proposedAction ? { proposedAction: item.proposedAction as unknown as Prisma.InputJsonValue } : {}),
  };
}

function jsonOrNull(value: object | null) {
  return value ? value as Prisma.InputJsonValue : Prisma.DbNull;
}

function fingerprint(value: unknown) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
