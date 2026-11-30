import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { authorizeCommercialRequest } from "../modules/enterprise/application/authorize-commercial-request";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "../modules/enterprise/presentation/api-response";
import type { EnterpriseApiClient } from "../modules/enterprise/domain/api-client";

const client: EnterpriseApiClient = {
  id: "credential-1", keyId: "abcdefgh", tenantId: "org-1", name: "Pilot", environment: "test",
  secretHash: "hash", scopes: ["vehicle:resolve"], manufacturerSlugs: ["ferrari"], active: true, expiresAt: null,
};

test("commercial authorization enforces scope before reserving quota", async () => {
  let reservations = 0;
  const result = await authorizeCommercialRequest({
    authorization: `Bearer scd_test.abcdefgh.${"s".repeat(32)}`,
    resource: "FITMENT_EVALUATION",
    operation: "fitment.evaluate",
    clients: { findByKeyId: async () => client },
    verifySecret: () => true,
    usage: { reserve: async () => { reservations += 1; return { allowed: true, remaining: 9, resetsAt: new Date() }; } },
  });
  assert.deepEqual(result, { ok: false, status: 403, code: "INSUFFICIENT_SCOPE", requiredScope: "fitment:evaluate" });
  assert.equal(reservations, 0);
});

test("commercial authorization returns bounded quota metadata", async () => {
  const resetsAt = new Date("2026-11-29T20:00:00.000Z");
  const result = await authorizeCommercialRequest({
    authorization: `Bearer scd_test.abcdefgh.${"s".repeat(32)}`,
    resource: "VEHICLE_RESOLUTION",
    operation: "vehicle.resolve",
    clients: { findByKeyId: async () => client },
    verifySecret: () => true,
    usage: { reserve: async () => ({ allowed: true, remaining: 9, resetsAt }) },
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.remaining, 9);
    assert.equal(result.resetsAt, resetsAt);
  }
});

test("enterprise envelopes carry request, version, evidence and usage metadata", () => {
  assert.equal(enterpriseRequestId("customer:request-1"), "customer:request-1");
  assert.notEqual(enterpriseRequestId("bad request id"), "bad request id");
  const success = enterpriseSuccess({ requestId: "r1", data: { ok: true }, usage: { operation: "x", units: 1, remaining: 2, resetsAt: "soon" } });
  assert.equal(success.apiVersion, "2026-11-29");
  assert.deepEqual(success.evidence, []);
  assert.equal(enterpriseError({ requestId: "r1", code: "NO", message: "No" }).error.retryable, false);
});

test("commercial routes use the shared gateway and do not access Prisma directly", () => {
  for (const path of ["app/api/v1/vehicles/resolve/route.ts", "app/api/v1/fitment/evaluate/route.ts"]) {
    const source = readFileSync(resolve(path), "utf8");
    assert.match(source, /authorizeEnterpriseRoute/);
    assert.doesNotMatch(source, /from ["']@\/lib\/prisma["']/);
  }
});

test("vehicle resolution GET describes the POST contract without invoking authorization", () => {
  const source = readFileSync(resolve("app/api/v1/vehicles/resolve/route.ts"), "utf8");
  const getHandler = source.slice(source.indexOf("export function GET"), source.indexOf("export async function POST"));

  assert.match(getHandler, /method: "POST"/);
  assert.match(getHandler, /endpoint: "\/api\/v1\/vehicles\/resolve"/);
  assert.match(getHandler, /ZFFEW59A080159742/);
  assert.match(getHandler, /https:\/\/developers\.supercardash\.com\/docs/);
  assert.doesNotMatch(getHandler, /authorizeEnterpriseRoute|prisma/);
});
