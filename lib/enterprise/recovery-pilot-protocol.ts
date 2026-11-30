import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nextPilotProtocolStatus, type PilotProtocolAction } from "@/modules/demand-recovery/domain/pilot-protocol";

type ProtocolDetails = {
  action: "SAVE_DRAFT" | "MARK_READY";
  name: string;
  productFamily: string;
  eligibilityDefinition: string;
  assignmentMethod: "PARTNER_ASSIGNED";
  minimumCompletedOutcomes: number;
  startsAt: Date;
  endsAt: Date;
};

export async function configureRecoveryPilotProtocol(input: { organizationId: string; actorUserId: string } & ({ action: "CLOSE" } | ProtocolDetails)) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.enterpriseRecoveryPilotProtocol.findUnique({ where: { organizationId: input.organizationId }, select: protocolSelect });
    const status = nextPilotProtocolStatus(existing?.status ?? null, input.action as PilotProtocolAction);
    if (!status) throw Object.assign(new Error("Pilot protocol transition is not allowed."), { code: "PILOT_PROTOCOL_CONFLICT" });
    if (input.action === "CLOSE") {
      if (!existing) throw Object.assign(new Error("Pilot protocol not found."), { code: "PILOT_PROTOCOL_NOT_FOUND" });
      const protocol = await tx.enterpriseRecoveryPilotProtocol.update({ where: { id: existing.id }, data: { status }, select: protocolSelect });
      await audit(tx, input, protocol.id, status);
      return protocol;
    }
    const details = { name: input.name, productFamily: input.productFamily, eligibilityDefinition: input.eligibilityDefinition, assignmentMethod: input.assignmentMethod, minimumCompletedOutcomes: input.minimumCompletedOutcomes, startsAt: input.startsAt, endsAt: input.endsAt, status };
    const protocol = existing
      ? await tx.enterpriseRecoveryPilotProtocol.update({ where: { id: existing.id }, data: details, select: protocolSelect })
      : await tx.enterpriseRecoveryPilotProtocol.create({ data: { organizationId: input.organizationId, createdById: input.actorUserId, ...details }, select: protocolSelect });
    await audit(tx, input, protocol.id, status);
    return protocol;
  });
}

async function audit(tx: Prisma.TransactionClient, input: { organizationId: string; actorUserId: string; action: PilotProtocolAction }, protocolId: string, status: string) {
  await tx.enterpriseAuditEvent.create({
    data: { organizationId: input.organizationId, actorUserId: input.actorUserId, method: "PUT", route: "/api/account/enterprise-recovery-pilot", resource: "RECOVERY_PILOT_PROTOCOL", requiredScope: "recovery-pilot:configure", outcome: input.action, status: 200, context: { protocolId, protocolStatus: status, billingActivation: "NOT_REQUESTED", externalExecution: "BLOCKED" } },
    select: { id: true },
  });
}

const protocolSelect = { id: true, name: true, productFamily: true, eligibilityDefinition: true, assignmentMethod: true, minimumCompletedOutcomes: true, startsAt: true, endsAt: true, status: true, updatedAt: true } as const;
