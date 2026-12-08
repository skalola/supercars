ALTER TABLE "MechanicDiagnosticEpisode" ADD COLUMN "reasoningRunId" TEXT, ADD COLUMN "reasoningRecord" JSONB;
CREATE UNIQUE INDEX "MechanicDiagnosticEpisode_reasoningRunId_key" ON "MechanicDiagnosticEpisode"("reasoningRunId");
