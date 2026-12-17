-- Preserve existing workspaces, subscriptions, entitlements and credentials.
ALTER TABLE "EnterpriseOrganization"
  ADD COLUMN "pilotProfile" TEXT,
  ADD COLUMN "pilotPlanId" TEXT,
  ADD CONSTRAINT "EnterpriseOrganization_pilotPlanId_check" CHECK (
    "pilotPlanId" IS NULL OR
    ("pilotProfile" IS NOT NULL AND "pilotPlanId" IN ('good', 'better', 'best'))
  ),
  ADD CONSTRAINT "EnterpriseOrganization_pilotProfile_check" CHECK (
    "pilotProfile" IS NULL OR
    ("pilotProfile", "partnerType") IN (
      ('vehicle-manufacturers', 'VEHICLE_MANUFACTURER'),
      ('dealers', 'DEALER'),
      ('parts-manufacturers', 'PARTS_MANUFACTURER'),
      ('parts-retailers', 'PARTS_RESELLER'),
      ('service-platforms', 'SERVICE_SHOP')
    )
  );
