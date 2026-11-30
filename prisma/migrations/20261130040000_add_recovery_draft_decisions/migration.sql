-- Explicit, idempotent internal draft lifecycle decisions. External execution remains blocked.
CREATE TABLE "EnterpriseRecoveryDraftDecision" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "draftQuoteId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "rationale" TEXT,
  "executionStatus" TEXT NOT NULL DEFAULT 'BLOCKED',
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnterpriseRecoveryDraftDecision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseRecoveryDraftDecision_organizationId_idempotencyKey_key" ON "EnterpriseRecoveryDraftDecision"("organizationId", "idempotencyKey");
CREATE INDEX "EnterpriseRecoveryDraftDecision_draftQuoteId_occurredAt_idx" ON "EnterpriseRecoveryDraftDecision"("draftQuoteId", "occurredAt");
CREATE INDEX "EnterpriseRecoveryDraftDecision_organizationId_decision_occurredAt_idx" ON "EnterpriseRecoveryDraftDecision"("organizationId", "decision", "occurredAt");

ALTER TABLE "EnterpriseRecoveryDraftDecision" ADD CONSTRAINT "EnterpriseRecoveryDraftDecision_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryDraftDecision" ADD CONSTRAINT "EnterpriseRecoveryDraftDecision_draftQuoteId_fkey" FOREIGN KEY ("draftQuoteId") REFERENCES "EnterpriseRecoveryDraftQuote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseRecoveryDraftDecision" ADD CONSTRAINT "EnterpriseRecoveryDraftDecision_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
