-- Internal-only draft quotes. No messaging, ordering, reservation, or external execution.
CREATE TABLE "EnterpriseRecoveryDraftQuote" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "recoveryCaseId" TEXT NOT NULL,
  "createdById" TEXT,
  "approvalId" TEXT NOT NULL,
  "productReference" TEXT NOT NULL,
  "evidenceReferences" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "quantity" INTEGER NOT NULL,
  "unitPriceMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL,
  "deliveryDays" INTEGER,
  "inventoryCheckedAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'INTERNAL_DRAFT',
  "executionStatus" TEXT NOT NULL DEFAULT 'BLOCKED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseRecoveryDraftQuote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseRecoveryDraftQuote_recoveryCaseId_key" ON "EnterpriseRecoveryDraftQuote"("recoveryCaseId");
CREATE UNIQUE INDEX "EnterpriseRecoveryDraftQuote_approvalId_key" ON "EnterpriseRecoveryDraftQuote"("approvalId");
CREATE INDEX "EnterpriseRecoveryDraftQuote_organizationId_status_expiresAt_idx" ON "EnterpriseRecoveryDraftQuote"("organizationId", "status", "expiresAt");

ALTER TABLE "EnterpriseRecoveryDraftQuote" ADD CONSTRAINT "EnterpriseRecoveryDraftQuote_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryDraftQuote" ADD CONSTRAINT "EnterpriseRecoveryDraftQuote_recoveryCaseId_fkey" FOREIGN KEY ("recoveryCaseId") REFERENCES "EnterpriseRecoveryCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryDraftQuote" ADD CONSTRAINT "EnterpriseRecoveryDraftQuote_approvalId_fkey" FOREIGN KEY ("approvalId") REFERENCES "EnterpriseRecoveryApproval"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryDraftQuote" ADD CONSTRAINT "EnterpriseRecoveryDraftQuote_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
