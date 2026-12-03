-- CreateTable
CREATE TABLE "MechanicMeasurementLimit" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "protocolId" TEXT NOT NULL,
    "readingId" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "makeSlug" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "marketCode" TEXT NOT NULL,
    "equipmentCodes" TEXT[],
    "evidenceLocator" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "reviewer" TEXT NOT NULL,
    "reviewReference" TEXT NOT NULL,
    "reviewedAt" TIMESTAMPTZ(3) NOT NULL,
    "validUntil" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MechanicMeasurementLimit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mechanic_measurement_limit_lookup" ON "MechanicMeasurementLimit"("modelId", "variantId", "year", "marketCode", "familyId", "protocolId");

-- CreateIndex
CREATE INDEX "MechanicMeasurementLimit_sourceId_idx" ON "MechanicMeasurementLimit"("sourceId");

-- AddForeignKey
ALTER TABLE "MechanicMeasurementLimit" ADD CONSTRAINT "MechanicMeasurementLimit_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "MechanicKnowledgeSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
