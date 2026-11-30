-- Immutable, organization-scoped pilot outcome attribution. No external action is introduced.
CREATE TABLE "EnterpriseRecoveryOutcome" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "recoveryCaseId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "outcome" TEXT NOT NULL,
  "evidenceReference" TEXT,
  "revenueMinor" INTEGER,
  "currency" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnterpriseRecoveryOutcome_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseRecoveryOutcome_recoveryCaseId_key" ON "EnterpriseRecoveryOutcome"("recoveryCaseId");
CREATE INDEX "EnterpriseRecoveryOutcome_organizationId_occurredAt_idx" ON "EnterpriseRecoveryOutcome"("organizationId", "occurredAt");
CREATE INDEX "EnterpriseRecoveryOutcome_organizationId_outcome_occurredAt_idx" ON "EnterpriseRecoveryOutcome"("organizationId", "outcome", "occurredAt");

ALTER TABLE "EnterpriseRecoveryOutcome" ADD CONSTRAINT "EnterpriseRecoveryOutcome_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryOutcome" ADD CONSTRAINT "EnterpriseRecoveryOutcome_recoveryCaseId_fkey" FOREIGN KEY ("recoveryCaseId") REFERENCES "EnterpriseRecoveryCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryOutcome" ADD CONSTRAINT "EnterpriseRecoveryOutcome_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
