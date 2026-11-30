import "server-only";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { resolveDraftStatus } from "@/modules/demand-recovery/domain/draft-lifecycle";
import { buildManualHandoffArtifact, hashManualHandoffArtifact } from "@/modules/demand-recovery/domain/manual-handoff";

export async function createManualRecoveryHandoff(input: { organizationId: string; recoveryCaseId: string; actorUserId: string; idempotencyKey: string }, now = new Date()) {
  return prisma.$transaction(async (tx) => {
    const replay = await tx.enterpriseRecoveryHandoffPackage.findUnique({
      where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } },
      select: handoffSelect,
    });
    if (replay) {
      if (replay.draftQuote.recoveryCaseId !== input.recoveryCaseId) throw codedError("Idempotency key was reused for another handoff.", "IDEMPOTENCY_CONFLICT");
      assertDraftCanBeHandedOff(replay.draftQuote, now);
      return serializeHandoff(replay, true);
    }

    const draft = await tx.enterpriseRecoveryDraftQuote.findFirst({
      where: { recoveryCaseId: input.recoveryCaseId, organizationId: input.organizationId },
      select: handoffDraftSelect,
    });
    if (!draft) throw codedError("Internal draft not found.", "DRAFT_NOT_FOUND");
    assertDraftCanBeHandedOff(draft, now);

    const packageId = crypto.randomUUID();
    const artifact = buildArtifact(packageId, now, draft);
    const handoff = await tx.enterpriseRecoveryHandoffPackage.create({
      data: {
        id: packageId,
        organizationId: input.organizationId,
        draftQuoteId: draft.id,
        actorUserId: input.actorUserId,
        idempotencyKey: input.idempotencyKey,
        artifactHash: hashManualHandoffArtifact(artifact),
        status: "READY_FOR_MANUAL_HANDOFF",
        executionStatus: "BLOCKED",
        createdAt: now,
      },
      select: handoffSelect,
    });
    await tx.enterpriseAuditEvent.create({
      data: {
        organizationId: input.organizationId,
        actorUserId: input.actorUserId,
        method: "POST",
        route: `/api/account/enterprise-recovery-cases/${input.recoveryCaseId}/manual-handoff`,
        resource: "RECOVERY_HANDOFF_PACKAGE",
        requiredScope: "recovery-case:manual-handoff",
        outcome: "CREATED",
        status: 201,
        context: { recoveryCaseId: input.recoveryCaseId, draftId: draft.id, handoffPackageId: handoff.id, externalDelivery: "DISABLED", executionStatus: "BLOCKED" },
      },
      select: { id: true },
    });
    return serializeHandoff(handoff, false);
  });
}

function assertDraftCanBeHandedOff(draft: HandoffDraft, now: Date) {
  const status = resolveDraftStatus(draft.status, draft.expiresAt, now);
  if (status === "EXPIRED") throw codedError("Internal draft has expired.", "DRAFT_EXPIRED");
  if (status !== "RELEASE_AUTHORIZED" || draft.executionStatus !== "BLOCKED") throw codedError("Release authorization is required before manual handoff.", "HANDOFF_NOT_AUTHORIZED");
}

function serializeHandoff(handoff: HandoffRecord, duplicate: boolean) {
  const artifact = buildArtifact(handoff.id, handoff.createdAt, handoff.draftQuote);
  if (hashManualHandoffArtifact(artifact) !== handoff.artifactHash) throw codedError("Handoff artifact integrity check failed.", "HANDOFF_INTEGRITY_FAILED");
  return {
    handoff: { id: handoff.id, artifactVersion: handoff.artifactVersion, artifactHash: handoff.artifactHash, status: handoff.status, executionStatus: handoff.executionStatus, createdAt: handoff.createdAt },
    artifact,
    duplicate,
  };
}

function buildArtifact(packageId: string, generatedAt: Date, draft: HandoffDraft) {
  return buildManualHandoffArtifact({ packageId, generatedAt, requestReference: draft.recoveryCase.requestReference, productReference: draft.productReference, evidenceReferences: draft.evidenceReferences, quantity: draft.quantity, unitPriceMinor: draft.unitPriceMinor, currency: draft.currency, deliveryDays: draft.deliveryDays, expiresAt: draft.expiresAt });
}

function codedError(message: string, code: string) {
  return Object.assign(new Error(message), { code });
}

const handoffDraftSelect = {
  id: true,
  recoveryCaseId: true,
  productReference: true,
  evidenceReferences: true,
  quantity: true,
  unitPriceMinor: true,
  currency: true,
  deliveryDays: true,
  expiresAt: true,
  status: true,
  executionStatus: true,
  recoveryCase: { select: { requestReference: true } },
} as const;

const handoffSelect = {
  id: true,
  artifactVersion: true,
  artifactHash: true,
  status: true,
  executionStatus: true,
  createdAt: true,
  draftQuote: { select: handoffDraftSelect },
} as const;

type HandoffDraft = {
  id: string;
  recoveryCaseId: string;
  productReference: string;
  evidenceReferences: string[];
  quantity: number;
  unitPriceMinor: number;
  currency: string;
  deliveryDays: number | null;
  expiresAt: Date;
  status: string;
  executionStatus: string;
  recoveryCase: { requestReference: string };
};

type HandoffRecord = {
  id: string;
  artifactVersion: string;
  artifactHash: string;
  status: string;
  executionStatus: string;
  createdAt: Date;
  draftQuote: HandoffDraft;
};
