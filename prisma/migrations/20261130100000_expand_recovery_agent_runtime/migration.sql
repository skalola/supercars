ALTER TABLE "EnterpriseRecoveryAgentRun"
ADD COLUMN "parentRunId" TEXT,
ADD COLUMN "providerRequests" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "durationMs" INTEGER,
ADD COLUMN "reservedTokens" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "totalTokens" INTEGER,
ADD COLUMN "providerRateLimit" JSONB,
ADD COLUMN "retryAt" TIMESTAMP(3);

CREATE INDEX "EnterpriseRecoveryAgentRun_actorUserId_createdAt_idx" ON "EnterpriseRecoveryAgentRun"("actorUserId", "createdAt");
CREATE INDEX "EnterpriseRecoveryAgentRun_parentRunId_createdAt_idx" ON "EnterpriseRecoveryAgentRun"("parentRunId", "createdAt");
ALTER TABLE "EnterpriseRecoveryAgentRun" ADD CONSTRAINT "EnterpriseRecoveryAgentRun_parentRunId_fkey" FOREIGN KEY ("parentRunId") REFERENCES "EnterpriseRecoveryAgentRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
