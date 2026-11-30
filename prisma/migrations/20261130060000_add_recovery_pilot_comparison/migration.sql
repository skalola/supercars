-- AlterTable
ALTER TABLE "EnterpriseRecoveryCase" ADD COLUMN "pilotCohort" TEXT,
ADD COLUMN "decisionContext" TEXT NOT NULL DEFAULT 'FACTORY_IDENTITY_ONLY';

-- AlterTable
ALTER TABLE "EnterpriseRecoveryOutcome" ADD COLUMN "contributionMinor" INTEGER;

-- CreateIndex
CREATE INDEX "EnterpriseRecoveryCase_organizationId_pilotCohort_createdAt_idx" ON "EnterpriseRecoveryCase"("organizationId", "pilotCohort", "createdAt");
