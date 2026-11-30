-- Organization-isolated demand-recovery review records. External execution remains blocked.
CREATE TABLE "EnterpriseRecoveryCase" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "createdById" TEXT,
  "requestReference" TEXT NOT NULL,
  "sourceFingerprint" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "productReference" TEXT,
  "evidenceReferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "reasons" JSONB NOT NULL,
  "questions" JSONB NOT NULL,
  "proposedAction" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseRecoveryCase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EnterpriseRecoveryApproval" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "recoveryCaseId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "decision" TEXT NOT NULL,
  "rationale" TEXT,
  "actionFingerprint" TEXT NOT NULL,
  "executionStatus" TEXT NOT NULL DEFAULT 'BLOCKED',
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnterpriseRecoveryApproval_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseRecoveryCase_organizationId_requestReference_key" ON "EnterpriseRecoveryCase"("organizationId", "requestReference");
CREATE INDEX "EnterpriseRecoveryCase_organizationId_status_updatedAt_idx" ON "EnterpriseRecoveryCase"("organizationId", "status", "updatedAt");
CREATE INDEX "EnterpriseRecoveryApproval_organizationId_occurredAt_idx" ON "EnterpriseRecoveryApproval"("organizationId", "occurredAt");
CREATE INDEX "EnterpriseRecoveryApproval_recoveryCaseId_occurredAt_idx" ON "EnterpriseRecoveryApproval"("recoveryCaseId", "occurredAt");

ALTER TABLE "EnterpriseRecoveryCase" ADD CONSTRAINT "EnterpriseRecoveryCase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryCase" ADD CONSTRAINT "EnterpriseRecoveryCase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryApproval" ADD CONSTRAINT "EnterpriseRecoveryApproval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryApproval" ADD CONSTRAINT "EnterpriseRecoveryApproval_recoveryCaseId_fkey" FOREIGN KEY ("recoveryCaseId") REFERENCES "EnterpriseRecoveryCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryApproval" ADD CONSTRAINT "EnterpriseRecoveryApproval_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
