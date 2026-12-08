-- Bounded enterprise integration runs and adapter checkpoints. No consumer tables are changed.
CREATE TABLE "EnterpriseIntegrationAdapter" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "environment" TEXT NOT NULL,
  "workflow" TEXT NOT NULL, "name" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "webhookUrl" TEXT, "webhookSigningKeyId" TEXT, "checkpoint" JSONB,
  "validatedAt" TIMESTAMP(3), "lastRunAt" TIMESTAMP(3), "lastSuccessAt" TIMESTAMP(3),
  "failureCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseIntegrationAdapter_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnterpriseBatchRun" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "adapterId" TEXT,
  "environment" TEXT NOT NULL, "workflow" TEXT NOT NULL, "idempotencyKey" TEXT NOT NULL, "inputHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RUNNING', "inputCount" INTEGER NOT NULL,
  "processedCount" INTEGER NOT NULL DEFAULT 0, "succeededCount" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0, "checkpoint" JSONB, "lastErrorCode" TEXT,
  "completedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "EnterpriseBatchRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseIntegrationAdapter_organizationId_environment_workflow_key" ON "EnterpriseIntegrationAdapter"("organizationId", "environment", "workflow");
CREATE INDEX "EnterpriseIntegrationAdapter_status_workflow_idx" ON "EnterpriseIntegrationAdapter"("status", "workflow");
CREATE UNIQUE INDEX "EnterpriseBatchRun_organizationId_environment_workflow_idempotencyKey_key" ON "EnterpriseBatchRun"("organizationId", "environment", "workflow", "idempotencyKey");
CREATE INDEX "EnterpriseBatchRun_organizationId_createdAt_idx" ON "EnterpriseBatchRun"("organizationId", "createdAt");
CREATE INDEX "EnterpriseBatchRun_status_updatedAt_idx" ON "EnterpriseBatchRun"("status", "updatedAt");

ALTER TABLE "EnterpriseIntegrationAdapter" ADD CONSTRAINT "EnterpriseIntegrationAdapter_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseBatchRun" ADD CONSTRAINT "EnterpriseBatchRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseBatchRun" ADD CONSTRAINT "EnterpriseBatchRun_adapterId_fkey" FOREIGN KEY ("adapterId") REFERENCES "EnterpriseIntegrationAdapter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
