-- AlterTable
ALTER TABLE "EnterpriseRecoveryCase" ADD COLUMN "pilotProtocolId" TEXT;

-- CreateIndex
CREATE INDEX "EnterpriseRecoveryCase_pilotProtocolId_pilotCohort_createdAt_idx" ON "EnterpriseRecoveryCase"("pilotProtocolId", "pilotCohort", "createdAt");

-- AddForeignKey
ALTER TABLE "EnterpriseRecoveryCase" ADD CONSTRAINT "EnterpriseRecoveryCase_pilotProtocolId_fkey" FOREIGN KEY ("pilotProtocolId") REFERENCES "EnterpriseRecoveryPilotProtocol"("id") ON DELETE SET NULL ON UPDATE CASCADE;
