CREATE TABLE "EnterpriseRecoveryAgentRun" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "recoveryCaseId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "interpretation" JSONB,
    "result" JSONB,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "toolCalls" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostMicros" INTEGER,
    "cancelRequestedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EnterpriseRecoveryAgentRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseRecoveryAgentRun_organizationId_idempotencyKey_key" ON "EnterpriseRecoveryAgentRun"("organizationId", "idempotencyKey");
CREATE INDEX "EnterpriseRecoveryAgentRun_organizationId_createdAt_idx" ON "EnterpriseRecoveryAgentRun"("organizationId", "createdAt");
CREATE INDEX "EnterpriseRecoveryAgentRun_organizationId_status_updatedAt_idx" ON "EnterpriseRecoveryAgentRun"("organizationId", "status", "updatedAt");
ALTER TABLE "EnterpriseRecoveryAgentRun" ADD CONSTRAINT "EnterpriseRecoveryAgentRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryAgentRun" ADD CONSTRAINT "EnterpriseRecoveryAgentRun_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryAgentRun" ADD CONSTRAINT "EnterpriseRecoveryAgentRun_recoveryCaseId_fkey" FOREIGN KEY ("recoveryCaseId") REFERENCES "EnterpriseRecoveryCase"("id") ON DELETE SET NULL ON UPDATE CASCADE;
