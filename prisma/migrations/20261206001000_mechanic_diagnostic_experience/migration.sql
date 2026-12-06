CREATE TABLE "MechanicDiagnosticEpisode" (
  "id" TEXT PRIMARY KEY, "sourceId" TEXT NOT NULL REFERENCES "MechanicKnowledgeSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "contractScope" TEXT NOT NULL, "repairEvent" TEXT NOT NULL, "familyId" TEXT NOT NULL, "skillDigest" TEXT NOT NULL,
  "variantId" TEXT NOT NULL, "hypothesisId" TEXT NOT NULL, "checks" TEXT[] NOT NULL, "observations" TEXT[] NOT NULL,
  "disposition" TEXT NOT NULL, "origin" TEXT NOT NULL, "consentRef" TEXT NOT NULL, "authorizedUses" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "evidenceRef" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL, "recordedBy" TEXT NOT NULL, "reviewedBy" TEXT, "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("reviewedBy" IS NULL OR ("reviewedBy" <> "recordedBy" AND "evidenceRef" IS NOT NULL AND "reviewedAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "MechanicDiagnosticEpisode_contractScope_repairEvent_key" ON "MechanicDiagnosticEpisode"("contractScope","repairEvent");
CREATE INDEX "MechanicDiagnosticEpisode_scope_page_idx" ON "MechanicDiagnosticEpisode"("contractScope","familyId","variantId","id");
CREATE INDEX "MechanicDiagnosticEpisode_expiresAt_idx" ON "MechanicDiagnosticEpisode"("expiresAt");
CREATE TABLE "MechanicWithdrawnConsent" (
  "digest" TEXT PRIMARY KEY, "withdrawnAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
