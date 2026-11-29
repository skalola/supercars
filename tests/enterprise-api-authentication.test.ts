import assert from "node:assert/strict";
import test from "node:test";
import { authenticateEnterpriseRequest } from "../modules/enterprise/application/authenticate-api-client";
import {
  canAccessManufacturer,
  parseEnterpriseAuthorizationHeader,
  type EnterpriseApiClient,
} from "../modules/enterprise/domain/api-client";
import { createEnterpriseApiAuditEvent } from "../modules/enterprise/presentation/api-audit";
import {
  hashEnterpriseApiSecret,
  parseEnterpriseApiClients,
  verifyEnterpriseApiSecret,
} from "../lib/enterprise/api-credentials";

const secret = "abcdefghijklmnopqrstuvwxyz0123456789AB";
const client: EnterpriseApiClient = {
  id: "client-1",
  keyId: "maker001",
  tenantId: "tenant-ferrari",
  name: "Ferrari Pilot",
  environment: "test",
  secretHash: hashEnterpriseApiSecret(secret),
  scopes: ["catalog:read", "market:read", "vehicle:read"],
  manufacturerSlugs: ["ferrari"],
  active: true,
  expiresAt: null,
};

test("enterprise credentials use a strict bearer format", () => {
  assert.deepEqual(
    parseEnterpriseAuthorizationHeader(`Bearer scd_test.maker001.${secret}`),
    { environment: "test", keyId: "maker001", secret },
  );
  assert.equal(parseEnterpriseAuthorizationHeader(`Basic scd_test.maker001.${secret}`), null);
  assert.equal(parseEnterpriseAuthorizationHeader("Bearer scd_test.maker001.short"), null);
});

test("authentication returns a tenant-scoped principal without secret material", async () => {
  const result = await authenticateEnterpriseRequest({
    authorization: `Bearer scd_test.maker001.${secret}`,
    resource: "VEHICLE_PASSPORT",
    repository: { async findByKeyId() { return client; } },
    verifySecret: verifyEnterpriseApiSecret,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.principal.tenantId, "tenant-ferrari");
  assert.equal("secret" in result.principal, false);
  assert.equal("secretHash" in result.principal, false);
  assert.equal(canAccessManufacturer(result.principal, "ferrari"), true);
  assert.equal(canAccessManufacturer(result.principal, "lamborghini"), false);
});

test("invalid, inactive, expired, and cross-environment keys fail identically", async () => {
  for (const candidate of [
    null,
    { ...client, active: false },
    { ...client, expiresAt: new Date("2020-01-01T00:00:00Z") },
    { ...client, environment: "live" as const },
  ]) {
    const result = await authenticateEnterpriseRequest({
      authorization: `Bearer scd_test.maker001.${secret}`,
      resource: "PUBLIC_CATALOG",
      repository: { async findByKeyId() { return candidate; } },
      verifySecret: verifyEnterpriseApiSecret,
      now: new Date("2026-01-01T00:00:00Z"),
    });
    assert.deepEqual(result, { ok: false, status: 401, code: "INVALID_API_KEY" });
  }
});

test("scope enforcement denies owner data even when vehicle access is granted", async () => {
  const result = await authenticateEnterpriseRequest({
    authorization: `Bearer scd_test.maker001.${secret}`,
    resource: "OWNER_DATA",
    repository: { async findByKeyId() { return client; } },
    verifySecret: verifyEnterpriseApiSecret,
  });
  assert.deepEqual(result, {
    ok: false,
    status: 403,
    code: "INSUFFICIENT_SCOPE",
    requiredScope: "vehicle-owner:read",
  });
});

test("environment client registry accepts hashes only and rejects unknown scopes", () => {
  const parsed = parseEnterpriseApiClients(JSON.stringify([{
    ...client,
    expiresAt: null,
  }]));
  assert.equal(parsed[0].secretHash, client.secretHash);
  assert.throws(() => parseEnterpriseApiClients(JSON.stringify([{
    ...client,
    scopes: ["admin:all"],
  }])));
  assert.throws(() => parseEnterpriseApiClients(JSON.stringify([client, client])));
});

test("enterprise audit projection strips query strings and carries no credential", () => {
  const event = createEnterpriseApiAuditEvent({
    clientId: "client-1",
    tenantId: "tenant-ferrari",
    method: "get",
    route: "/api/v1/vehicles/ABC?api_key=never-log-this",
    resource: "VEHICLE_PASSPORT",
    requiredScope: "vehicle:read",
    outcome: "ALLOWED",
    status: 200,
    occurredAt: "2026-11-29T12:00:00.000Z",
  });
  assert.equal(event.method, "GET");
  assert.equal(event.route, "/api/v1/vehicles/ABC");
  assert.equal(JSON.stringify(event).includes("api_key"), false);
});
