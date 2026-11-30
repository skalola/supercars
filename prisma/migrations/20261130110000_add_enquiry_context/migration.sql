CREATE TABLE "EnterpriseEnquiryDatasetRevision" (
    "id" TEXT PRIMARY KEY,
    "organizationId" TEXT NOT NULL REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "name" TEXT NOT NULL,
    "classification" TEXT NOT NULL CHECK ("classification" IN ('SAMPLE', 'CUSTOMER')),
    "sourceReference" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "recordCount" INTEGER NOT NULL,
    "records" JSONB NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "EnterpriseEnquiryDatasetRevision_organizationId_id_key" ON "EnterpriseEnquiryDatasetRevision"("organizationId", "id");
CREATE INDEX "EnterpriseEnquiryDatasetRevision_organizationId_importedAt_idx" ON "EnterpriseEnquiryDatasetRevision"("organizationId", "importedAt");

CREATE TABLE "EnterpriseEnquiryConversation" (
    "id" TEXT PRIMARY KEY,
    "organizationId" TEXT NOT NULL REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "datasetRevisionId" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "vehicle" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EnterpriseEnquiryConversation_dataset_fkey" FOREIGN KEY ("organizationId", "datasetRevisionId") REFERENCES "EnterpriseEnquiryDatasetRevision"("organizationId", "id") ON DELETE NO ACTION ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "EnterpriseEnquiryConversation_organizationId_id_key" ON "EnterpriseEnquiryConversation"("organizationId", "id");
CREATE INDEX "EnterpriseEnquiryConversation_organizationId_updatedAt_idx" ON "EnterpriseEnquiryConversation"("organizationId", "updatedAt");

ALTER TABLE "EnterpriseRecoveryAgentRun" ADD COLUMN "conversationId" TEXT, ADD COLUMN "conversationMessage" TEXT;
ALTER TABLE "EnterpriseRecoveryAgentRun" ADD CONSTRAINT "EnterpriseRecoveryAgentRun_conversation_fkey" FOREIGN KEY ("organizationId", "conversationId") REFERENCES "EnterpriseEnquiryConversation"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "EnterpriseRecoveryAgentRun_organizationId_conversationId_createdAt_idx" ON "EnterpriseRecoveryAgentRun"("organizationId", "conversationId", "createdAt");
