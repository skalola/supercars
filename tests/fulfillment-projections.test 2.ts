import assert from "node:assert/strict";
import test from "node:test";
import {
  sanitizePartnerDecisionAuditContext,
  sanitizePartnerScopedData,
  sanitizeScopedDataForOwner,
  sanitizeUserFacingEvents,
} from "../lib/fulfillment/projections";

test("partner projections recursively remove platform financial and administrative data", () => {
  const result = sanitizePartnerScopedData({
    vehicle: { vin: "VIN-1", internalNotes: "private" },
    fees: [{ platformFee: 500, description: "booking" }],
    paymentStatus: "PAID",
  });
  assert.deepEqual(result, {
    vehicle: { vin: "VIN-1" },
    fees: [{ description: "booking" }],
  });
});

test("owner projections recursively remove third-party contact details and decision links", () => {
  const result = sanitizeScopedDataForOwner({
    shopName: "Example Shop",
    shopEmail: "private@example.com",
    nested: { contactPhone: "+1 555 0100", status: "READY" },
    packages: [{ acceptUrl: "https://secret.example/accept", title: "Service" }],
  });
  assert.deepEqual(result, {
    shopName: "Example Shop",
    nested: { status: "READY" },
    packages: [{ title: "Service" }],
  });
});

test("audit context is bounded before persistence", () => {
  const result = sanitizePartnerDecisionAuditContext({
    requestMethod: "POST-WITH-EXCESS-TEXT",
    routePath: "/accept",
    ipAddress: "127.0.0.1",
    userAgent: "x".repeat(500),
    referer: undefined,
    contentType: "application/json",
    submittedVia: "FORM",
  });
  assert.ok(result?.requestMethod);
  assert.ok(result.userAgent);
  assert.equal(result.requestMethod.length, 16);
  assert.equal(result.userAgent.length, 400);
  assert.equal(result?.referer, null);
});

test("user-facing events expose only the public audit projection", () => {
  const createdAt = new Date("2026-11-29T00:00:00.000Z");
  const events = sanitizeUserFacingEvents([{
    id: "event-1",
    previousStatus: "SENT",
    newStatus: "VIEWED",
    actorType: "PARTNER",
    createdAt,
    note: "must not be returned",
  }]);
  assert.deepEqual(events, [{ id: "event-1", previousStatus: "SENT", newStatus: "VIEWED", actorType: "PARTNER", createdAt }]);
});
