import type { Prisma } from "@prisma/client";
import { RecoveryAgentRunError } from "./recovery-agent-runs";

export async function ensurePilotSandboxOperation(tx: Prisma.TransactionClient, {
  organizationId, operation, now, requestLimit, windowSeconds,
}: {
  organizationId: string;
  operation: string;
  now: Date;
  requestLimit: number;
  windowSeconds: number;
}) {
  const identity = { organizationId, environment: "test", operation };
  const entitlement = await tx.enterpriseEntitlement.upsert({
    where: { organizationId_environment_operation: identity }, create: { ...identity, startsAt: now }, update: {},
    select: { status: true, startsAt: true, endsAt: true },
  });
  if (entitlement.status !== "ACTIVE" || entitlement.startsAt > now || (entitlement.endsAt && entitlement.endsAt <= now)) {
    throw new RecoveryAgentRunError("NOT_ENTITLED", 403);
  }
  const quota = await tx.enterpriseQuotaPolicy.upsert({
    where: { organizationId_environment_operation: identity },
    create: { ...identity, requestLimit, windowSeconds }, update: {}, select: { status: true },
  });
  if (quota.status !== "ACTIVE") throw new RecoveryAgentRunError("QUOTA_UNAVAILABLE", 503);
}
