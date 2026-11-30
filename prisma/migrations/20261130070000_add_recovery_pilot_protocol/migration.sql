-- CreateTable
CREATE TABLE "EnterpriseRecoveryPilotProtocol" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT,
    "name" TEXT NOT NULL,
    "productFamily" TEXT NOT NULL,
    "eligibilityDefinition" TEXT NOT NULL,
    "assignmentMethod" TEXT NOT NULL DEFAULT 'PARTNER_ASSIGNED',
    "minimumCompletedOutcomes" INTEGER NOT NULL DEFAULT 30,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EnterpriseRecoveryPilotProtocol_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnterpriseRecoveryPilotProtocol_organizationId_key" ON "EnterpriseRecoveryPilotProtocol"("organizationId");

-- CreateIndex
CREATE INDEX "EnterpriseRecoveryPilotProtocol_status_startsAt_endsAt_idx" ON "EnterpriseRecoveryPilotProtocol"("status", "startsAt", "endsAt");

-- AddForeignKey
ALTER TABLE "EnterpriseRecoveryPilotProtocol" ADD CONSTRAINT "EnterpriseRecoveryPilotProtocol_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnterpriseRecoveryPilotProtocol" ADD CONSTRAINT "EnterpriseRecoveryPilotProtocol_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
