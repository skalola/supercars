-- Additive B2B control plane. Consumer auth, commerce, and payment tables are unchanged.
CREATE TABLE "EnterpriseOrganization" (
  "id" TEXT NOT NULL, "slug" TEXT NOT NULL, "name" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE', "partnerType" TEXT NOT NULL,
  "manufacturerSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseOrganization_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseOrganizationMembership" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'DEVELOPER', "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseOrganizationMembership_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseApiCredential" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "createdById" TEXT,
  "rotatedFromId" TEXT, "keyId" TEXT NOT NULL, "name" TEXT NOT NULL,
  "environment" TEXT NOT NULL, "secretHash" TEXT NOT NULL,
  "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[], "manufacturerSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "status" TEXT NOT NULL DEFAULT 'ACTIVE', "expiresAt" TIMESTAMP(3),
  "lastUsedAt" TIMESTAMP(3), "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseApiCredential_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseEntitlement" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "environment" TEXT NOT NULL,
  "operation" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "endsAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseEntitlement_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseQuotaPolicy" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "environment" TEXT NOT NULL,
  "operation" TEXT NOT NULL, "windowSeconds" INTEGER NOT NULL, "requestLimit" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "EnterpriseQuotaPolicy_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseUsageBucket" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "environment" TEXT NOT NULL,
  "operation" TEXT NOT NULL, "bucketStart" TIMESTAMP(3) NOT NULL,
  "requestCount" INTEGER NOT NULL DEFAULT 0, "errorCount" INTEGER NOT NULL DEFAULT 0,
  "estimatedCostMicros" BIGINT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EnterpriseUsageBucket_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseVehicleGrant" (
  "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "vehicleId" TEXT NOT NULL,
  "purpose" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'ACTIVE', "expiresAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "EnterpriseVehicleGrant_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EnterpriseAuditEvent" (
  "id" TEXT NOT NULL, "organizationId" TEXT, "credentialId" TEXT, "actorUserId" TEXT,
  "requestId" TEXT, "method" TEXT NOT NULL, "route" TEXT NOT NULL, "resource" TEXT NOT NULL,
  "requiredScope" TEXT NOT NULL, "outcome" TEXT NOT NULL, "status" INTEGER NOT NULL,
  "context" JSONB, "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EnterpriseAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnterpriseOrganization_slug_key" ON "EnterpriseOrganization"("slug");
CREATE INDEX "EnterpriseOrganization_status_createdAt_idx" ON "EnterpriseOrganization"("status", "createdAt");
CREATE INDEX "EnterpriseOrganization_partnerType_status_idx" ON "EnterpriseOrganization"("partnerType", "status");
CREATE UNIQUE INDEX "EnterpriseOrganizationMembership_organizationId_userId_key" ON "EnterpriseOrganizationMembership"("organizationId", "userId");
CREATE INDEX "EnterpriseOrganizationMembership_userId_status_idx" ON "EnterpriseOrganizationMembership"("userId", "status");
CREATE INDEX "EnterpriseOrganizationMembership_organizationId_status_idx" ON "EnterpriseOrganizationMembership"("organizationId", "status");
CREATE UNIQUE INDEX "EnterpriseApiCredential_keyId_key" ON "EnterpriseApiCredential"("keyId");
CREATE UNIQUE INDEX "EnterpriseApiCredential_rotatedFromId_key" ON "EnterpriseApiCredential"("rotatedFromId");
CREATE INDEX "EnterpriseApiCredential_organizationId_environment_status_idx" ON "EnterpriseApiCredential"("organizationId", "environment", "status");
CREATE INDEX "EnterpriseApiCredential_status_expiresAt_idx" ON "EnterpriseApiCredential"("status", "expiresAt");
CREATE UNIQUE INDEX "EnterpriseEntitlement_organizationId_environment_operation_key" ON "EnterpriseEntitlement"("organizationId", "environment", "operation");
CREATE INDEX "EnterpriseEntitlement_organizationId_status_endsAt_idx" ON "EnterpriseEntitlement"("organizationId", "status", "endsAt");
CREATE UNIQUE INDEX "EnterpriseQuotaPolicy_organizationId_environment_operation_key" ON "EnterpriseQuotaPolicy"("organizationId", "environment", "operation");
CREATE INDEX "EnterpriseQuotaPolicy_organizationId_status_idx" ON "EnterpriseQuotaPolicy"("organizationId", "status");
CREATE UNIQUE INDEX "EnterpriseUsageBucket_organizationId_environment_operation_bucketStart_key" ON "EnterpriseUsageBucket"("organizationId", "environment", "operation", "bucketStart");
CREATE INDEX "EnterpriseUsageBucket_organizationId_bucketStart_idx" ON "EnterpriseUsageBucket"("organizationId", "bucketStart");
CREATE UNIQUE INDEX "EnterpriseVehicleGrant_organizationId_vehicleId_purpose_key" ON "EnterpriseVehicleGrant"("organizationId", "vehicleId", "purpose");
CREATE INDEX "EnterpriseVehicleGrant_organizationId_status_expiresAt_idx" ON "EnterpriseVehicleGrant"("organizationId", "status", "expiresAt");
CREATE INDEX "EnterpriseVehicleGrant_vehicleId_status_idx" ON "EnterpriseVehicleGrant"("vehicleId", "status");
CREATE INDEX "EnterpriseAuditEvent_organizationId_occurredAt_idx" ON "EnterpriseAuditEvent"("organizationId", "occurredAt");
CREATE INDEX "EnterpriseAuditEvent_credentialId_occurredAt_idx" ON "EnterpriseAuditEvent"("credentialId", "occurredAt");
CREATE INDEX "EnterpriseAuditEvent_outcome_occurredAt_idx" ON "EnterpriseAuditEvent"("outcome", "occurredAt");
CREATE INDEX "EnterpriseAuditEvent_requestId_idx" ON "EnterpriseAuditEvent"("requestId");

ALTER TABLE "EnterpriseOrganizationMembership" ADD CONSTRAINT "EnterpriseOrganizationMembership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseOrganizationMembership" ADD CONSTRAINT "EnterpriseOrganizationMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseApiCredential" ADD CONSTRAINT "EnterpriseApiCredential_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseApiCredential" ADD CONSTRAINT "EnterpriseApiCredential_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnterpriseApiCredential" ADD CONSTRAINT "EnterpriseApiCredential_rotatedFromId_fkey" FOREIGN KEY ("rotatedFromId") REFERENCES "EnterpriseApiCredential"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnterpriseEntitlement" ADD CONSTRAINT "EnterpriseEntitlement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseQuotaPolicy" ADD CONSTRAINT "EnterpriseQuotaPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseUsageBucket" ADD CONSTRAINT "EnterpriseUsageBucket_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseVehicleGrant" ADD CONSTRAINT "EnterpriseVehicleGrant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseVehicleGrant" ADD CONSTRAINT "EnterpriseVehicleGrant_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnterpriseAuditEvent" ADD CONSTRAINT "EnterpriseAuditEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "EnterpriseOrganization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnterpriseAuditEvent" ADD CONSTRAINT "EnterpriseAuditEvent_credentialId_fkey" FOREIGN KEY ("credentialId") REFERENCES "EnterpriseApiCredential"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnterpriseAuditEvent" ADD CONSTRAINT "EnterpriseAuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
