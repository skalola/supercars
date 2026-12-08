-- Isolated enterprise subscription mapping. Consumer payment and fulfillment tables are unchanged.
CREATE TABLE "EnterpriseBillingSubscription" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "environment" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'STRIPE',
  "providerCustomerId" TEXT NOT NULL,
  "providerSubscriptionId" TEXT,
  "providerPriceId" TEXT,
  "planCode" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'INCOMPLETE',
  "overageMode" TEXT NOT NULL DEFAULT 'BLOCK',
  "currentPeriodStart" TIMESTAMP(3),
  "currentPeriodEnd" TIMESTAMP(3),
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "lastProviderEventId" TEXT,
  "lastProviderEventAt" TIMESTAMP(3),
  "reconciledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseBillingSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseBillingSubscription_providerSubscriptionId_key" ON "EnterpriseBillingSubscription"("providerSubscriptionId");
CREATE UNIQUE INDEX "EnterpriseBillingSubscription_organizationId_environment_key" ON "EnterpriseBillingSubscription"("organizationId", "environment");
CREATE INDEX "EnterpriseBillingSubscription_providerCustomerId_idx" ON "EnterpriseBillingSubscription"("providerCustomerId");
CREATE INDEX "EnterpriseBillingSubscription_status_currentPeriodEnd_idx" ON "EnterpriseBillingSubscription"("status", "currentPeriodEnd");

ALTER TABLE "EnterpriseBillingSubscription" ADD CONSTRAINT "EnterpriseBillingSubscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
