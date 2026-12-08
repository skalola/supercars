-- Additive ownership/privacy foundation. Existing vehicle history remains intact.
ALTER TABLE "VehicleDocument" ADD COLUMN "ownerId" TEXT;

CREATE TABLE "VehicleOwnership" (
  "id" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMP(3),
  "endReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VehicleOwnership_pkey" PRIMARY KEY ("id")
);

-- Attribute legacy private documents to the owner who controlled the vehicle
-- when this privacy boundary was introduced. Future transfers do not change it.
UPDATE "VehicleDocument" document
SET "ownerId" = vehicle."ownerId"
FROM "Vehicle" vehicle
WHERE document."vehicleId" = vehicle."id";

-- Establish one open ownership period for every currently claimed vehicle.
INSERT INTO "VehicleOwnership" ("id", "vehicleId", "ownerId", "startedAt", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, vehicle."id", vehicle."ownerId", vehicle."createdAt", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Vehicle" vehicle
WHERE vehicle."ownerId" IS NOT NULL AND vehicle."status" = 'CLAIMED';

CREATE INDEX "VehicleDocument_vehicleId_ownerId_createdAt_idx" ON "VehicleDocument"("vehicleId", "ownerId", "createdAt");
CREATE INDEX "VehicleDocument_ownerId_createdAt_idx" ON "VehicleDocument"("ownerId", "createdAt");
CREATE INDEX "VehicleOwnership_vehicleId_endedAt_idx" ON "VehicleOwnership"("vehicleId", "endedAt");
CREATE INDEX "VehicleOwnership_ownerId_endedAt_idx" ON "VehicleOwnership"("ownerId", "endedAt");

ALTER TABLE "VehicleDocument" ADD CONSTRAINT "VehicleDocument_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VehicleOwnership" ADD CONSTRAINT "VehicleOwnership_vehicleId_fkey"
  FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VehicleOwnership" ADD CONSTRAINT "VehicleOwnership_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
