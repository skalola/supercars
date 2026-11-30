-- CreateTable
CREATE TABLE "EnterpriseRecoveryHandoffPackage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "draftQuoteId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "artifactVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "artifactHash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'READY_FOR_MANUAL_HANDOFF',
    "executionStatus" TEXT NOT NULL DEFAULT 'BLOCKED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnterpriseRecoveryHandoffPackage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnterpriseRecoveryHandoffPackage_draftQuoteId_key" ON "EnterpriseRecoveryHandoffPackage"("draftQuoteId");

-- CreateIndex
CREATE UNIQUE INDEX "EnterpriseRecoveryHandoffPackage_organizationId_idempotencyKey_key" ON "EnterpriseRecoveryHandoffPackage"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "EnterpriseRecoveryHandoffPackage_organizationId_createdAt_idx" ON "EnterpriseRecoveryHandoffPackage"("organizationId", "createdAt");

-- AddForeignKey
ALTER TABLE "EnterpriseRecoveryHandoffPackage" ADD CONSTRAINT "EnterpriseRecoveryHandoffPackage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnterpriseRecoveryHandoffPackage" ADD CONSTRAINT "EnterpriseRecoveryHandoffPackage_draftQuoteId_fkey" FOREIGN KEY ("draftQuoteId") REFERENCES "EnterpriseRecoveryDraftQuote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnterpriseRecoveryHandoffPackage" ADD CONSTRAINT "EnterpriseRecoveryHandoffPackage_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
