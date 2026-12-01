CREATE TABLE "EnterprisePartsShadowWaiver" (
  "runId" TEXT PRIMARY KEY,
  "operator" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnterprisePartsShadowWaiver_runId_fkey" FOREIGN KEY ("runId")
    REFERENCES "EnterprisePartsShadowSettlement" ("runId") ON DELETE RESTRICT ON UPDATE CASCADE
);
