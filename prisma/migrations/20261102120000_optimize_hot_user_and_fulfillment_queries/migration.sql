-- Remove an index duplicated by the unique public transaction token constraint.
DROP INDEX IF EXISTS "FulfillmentRequest_publicTransactionToken_idx";

-- Auth and garage pages filter by owner/user and then order or constrain these fields.
CREATE INDEX "Session_userId_expires_idx" ON "Session"("userId", "expires");
CREATE INDEX "Vehicle_ownerId_status_createdAt_idx" ON "Vehicle"("ownerId", "status", "createdAt");
CREATE INDEX "Listing_sellerId_status_updatedAt_idx" ON "Listing"("sellerId", "status", "updatedAt");

-- Transaction access is resolved through buyer, vehicle, listing, or linked party.
CREATE INDEX "FulfillmentRequest_buyerId_updatedAt_idx" ON "FulfillmentRequest"("buyerId", "updatedAt");
CREATE INDEX "FulfillmentRequest_vehicleId_idx" ON "FulfillmentRequest"("vehicleId");
CREATE INDEX "FulfillmentRequest_listingId_idx" ON "FulfillmentRequest"("listingId");
CREATE INDEX "FulfillmentRequest_status_updatedAt_idx" ON "FulfillmentRequest"("status", "updatedAt");
CREATE INDEX "FulfillmentParty_userId_fulfillmentRequestId_idx" ON "FulfillmentParty"("userId", "fulfillmentRequestId");

-- Latest-record lookups use DISTINCT ON with createdAt ordering.
DROP INDEX IF EXISTS "FulfillmentEvent_fulfillmentRequestId_idx";
CREATE INDEX "FulfillmentEvent_fulfillmentRequestId_createdAt_idx" ON "FulfillmentEvent"("fulfillmentRequestId", "createdAt");

DROP INDEX IF EXISTS "DepositIntent_fulfillmentRequestId_idx";
CREATE INDEX "DepositIntent_fulfillmentRequestId_createdAt_idx" ON "DepositIntent"("fulfillmentRequestId", "createdAt");
