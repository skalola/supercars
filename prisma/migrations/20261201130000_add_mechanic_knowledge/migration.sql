-- CreateTable
CREATE TABLE "MechanicKnowledgeSource" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "revision" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "rightsReference" TEXT NOT NULL,
    "approvedUses" TEXT[],
    "organizationId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "digest" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MechanicKnowledgeSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MechanicDiagnosticRule" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "yearFrom" INTEGER NOT NULL,
    "yearTo" INTEGER NOT NULL,
    "marketCode" TEXT,
    "variantId" TEXT,
    "equipmentCodes" TEXT[],
    "symptomCode" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "verificationCheck" TEXT NOT NULL,
    "evidenceLocator" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "reviewer" TEXT NOT NULL,
    "reviewReference" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MechanicDiagnosticRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MechanicRecallSnapshot" (
    "scopeKey" TEXT NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "modelYear" INTEGER NOT NULL,
    "campaignIds" TEXT[],
    "checkedAt" TIMESTAMP(3) NOT NULL,
    "sourceRevision" TEXT NOT NULL,

    CONSTRAINT "MechanicRecallSnapshot_pkey" PRIMARY KEY ("scopeKey")
);

-- CreateIndex
CREATE UNIQUE INDEX "MechanicKnowledgeSource_code_revision_key" ON "MechanicKnowledgeSource"("code", "revision");

-- CreateIndex
CREATE INDEX "MechanicDiagnosticRule_modelId_symptomCode_validUntil_idx" ON "MechanicDiagnosticRule"("modelId", "symptomCode", "validUntil");

-- CreateIndex
CREATE UNIQUE INDEX "MechanicDiagnosticRule_sourceId_code_key" ON "MechanicDiagnosticRule"("sourceId", "code");

-- AddForeignKey
ALTER TABLE "MechanicDiagnosticRule" ADD CONSTRAINT "MechanicDiagnosticRule_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MechanicKnowledgeSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
