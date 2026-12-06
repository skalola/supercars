-- CreateTable
CREATE TABLE "MechanicAssertion" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "predicate" TEXT NOT NULL,
    "affirmed" BOOLEAN NOT NULL DEFAULT true,
    "object" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "conditions" TEXT[],
    "locator" TEXT NOT NULL,
    "competencies" TEXT[],
    "uses" TEXT[],
    "digest" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "author" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "replaces" TEXT,
    "reviewer" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MechanicAssertion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MechanicKnowledgeReport" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "externalKey" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "object" TEXT NOT NULL,
    "recordedBy" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'REPORTED',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MechanicKnowledgeReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MechanicAssertion_replaces_key" ON "MechanicAssertion"("replaces");

-- CreateIndex
CREATE INDEX "MechanicAssertion_subject_predicate_scope_status_idx" ON "MechanicAssertion"("subject", "predicate", "scope", "status");

-- CreateIndex
CREATE INDEX "MechanicAssertion_object_predicate_status_idx" ON "MechanicAssertion"("object", "predicate", "status");

-- CreateIndex
CREATE INDEX "MechanicAssertion_status_id_idx" ON "MechanicAssertion"("status", "id");

-- CreateIndex
CREATE UNIQUE INDEX "MechanicAssertion_sourceId_digest_key" ON "MechanicAssertion"("sourceId", "digest");

-- CreateIndex
CREATE UNIQUE INDEX "MechanicKnowledgeReport_sourceId_externalKey_key" ON "MechanicKnowledgeReport"("sourceId", "externalKey");

-- AddForeignKey
ALTER TABLE "MechanicAssertion" ADD CONSTRAINT "MechanicAssertion_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MechanicKnowledgeSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MechanicKnowledgeReport" ADD CONSTRAINT "MechanicKnowledgeReport_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MechanicKnowledgeSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE INDEX "MechanicAssertion_public_search" ON "MechanicAssertion" USING gin
(to_tsvector('english', subject || ' ' || object || ' ' || statement))
WHERE status = 'PUBLISHED';
ALTER TABLE "MechanicAssertion" ADD CHECK (status IN ('PENDING','APPROVED','PUBLISHED','REJECTED','SUPERSEDED'));
ALTER TABLE "MechanicAssertion" ADD CHECK (status NOT IN ('APPROVED','PUBLISHED') OR ("reviewer" IS NOT NULL AND "reviewer" <> author AND "reviewedAt" IS NOT NULL));
ALTER TABLE "MechanicAssertion" ADD CHECK (status <> 'PUBLISHED' OR "publishedAt" IS NOT NULL);
