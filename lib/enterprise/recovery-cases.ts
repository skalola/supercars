import "server-only";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { RecoveryCasePreview } from "@/modules/demand-recovery/domain/recovery-case-planner";
import { isPilotCohortAssignmentAllowed, isPilotProtocolActive } from "@/modules/demand-recovery/domain/pilot-protocol";

export async function persistRecoveryCases(input: { organizationId: string; actorUserId: string | null; source: unknown; cases: RecoveryCasePreview[] }, now = new Date()) {
  const sourceFingerprint = fingerprint(input.source);
  return prisma.$transaction(async (tx) => {
    const hasPilotAssignments = input.cases.some((item) => item.pilotCohort !== null);
    const protocol = hasPilotAssignments ? await tx.enterpriseRecoveryPilotProtocol.findUnique({ where: { organizationId: input.organizationId }, select: { id: true, status: true, startsAt: true, endsAt: true } }) : null;
    if (hasPilotAssignments && !isPilotProtocolActive(protocol, now)) throw Object.assign(new Error("A ready, in-window pilot protocol is required for cohort assignment."), { code: "PILOT_PROTOCOL_NOT_ACTIVE" });
    const existing = await tx.enterpriseRecoveryCase.findMany({ where: { organizationId: input.organizationId, requestReference: { in: input.cases.map((item) => item.requestReference) } }, select: { id: true, requestReference: true, pilotCohort: true, pilotProtocolId: true } });
    const existingByReference = new Map(existing.map((item) => [item.requestReference, item]));
    const saved = [];
    for (const item of input.cases) {
      const current = existingByReference.get(item.requestReference);
      const pilotProtocolId = item.pilotCohort ? protocol!.id : null;
      if (!isPilotCohortAssignmentAllowed(current, item.pilotCohort, pilotProtocolId)) throw Object.assign(new Error("Pilot cohort assignments are immutable."), { code: "PILOT_COHORT_IMMUTABLE" });
      saved.push(await tx.enterpriseRecoveryCase.upsert({
        where: { organizationId_requestReference: { organizationId: input.organizationId, requestReference: item.requestReference } },
        create: caseData(input, item, sourceFingerprint, pilotProtocolId),
        update: {
          sourceFingerprint, status: item.status, productReference: item.productReference, pilotCohort: current?.pilotCohort ?? item.pilotCohort,
          pilotProtocolId: current?.pilotProtocolId ?? pilotProtocolId, decisionContext: item.decisionContext, evidenceReferences: item.evidenceReferences,
          reasons: item.reasons, questions: item.questions, proposedAction: jsonOrNull(item.proposedAction),
        },
        select: recoveryCaseSelect,
      }));
    }
    if (hasPilotAssignments) await tx.enterpriseAuditEvent.create({ data: { organizationId: input.organizationId, actorUserId: input.actorUserId, method: "POST", route: "/api/account/enterprise-recovery-cases", resource: "RECOVERY_PILOT_ASSIGNMENT", requiredScope: "recovery-case:import", outcome: "BOUND_TO_PROTOCOL", status: 200, context: { pilotProtocolId: protocol!.id, assignedCount: input.cases.filter((item) => item.pilotCohort).length, cohortReassignment: "BLOCKED", externalExecution: "BLOCKED" } }, select: { id: true } });
    return saved;
  });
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
  id: true, requestReference: true, status: true, productReference: true, pilotCohort: true, pilotProtocolId: true, decisionContext: true,
  evidenceReferences: true, reasons: true, questions: true, proposedAction: true, updatedAt: true,
} as const;

function caseData(input: { organizationId: string; actorUserId: string | null }, item: RecoveryCasePreview, sourceFingerprint: string, pilotProtocolId: string | null) {
  return {
    organizationId: input.organizationId,
    createdById: input.actorUserId,
    requestReference: item.requestReference,
    sourceFingerprint,
    status: item.status,
    productReference: item.productReference,
    pilotCohort: item.pilotCohort,
    pilotProtocolId,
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
