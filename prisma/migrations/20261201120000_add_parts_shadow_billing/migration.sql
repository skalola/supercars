ALTER TABLE "EnterpriseRecoveryAgentRun" ADD COLUMN "shadowRateVersion" TEXT;

CREATE TABLE "EnterprisePartsShadowSettlement" (
  "runId" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "environment" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "rateVersion" TEXT NOT NULL,
  "disposition" TEXT NOT NULL,
  "inputTokens" INTEGER NOT NULL CHECK ("inputTokens" >= 0),
  "outputTokens" INTEGER NOT NULL CHECK ("outputTokens" >= 0),
  "deterministicTurns" INTEGER NOT NULL CHECK ("deterministicTurns" IN (0, 1)),
  "completedAt" TIMESTAMP(3) NOT NULL
);

CREATE INDEX "enterprise_parts_shadow_scope_idx"
ON "EnterprisePartsShadowSettlement" ("organizationId", "environment", "completedAt");
