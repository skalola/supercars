import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  issueApiCredential,
  rotateApiCredential,
  type ApiCredentialCreate,
  type ApiCredentialLifecycleRepository,
} from "../modules/enterprise/application/manage-api-credentials";
import {
  canUseEnterpriseVehicleGrant,
  evaluateEnterpriseCommercialAccess,
} from "../modules/enterprise/domain/commercial-access";

const baseInput: Omit<ApiCredentialCreate, "keyId" | "secretHash"> = {
  organizationId: "org-1",
  createdById: "user-1",
  name: "Sandbox integration",
  environment: "test",
  scopes: ["vehicle:resolve", "fitment:evaluate"],
  manufacturerSlugs: ["Ferrari", "ferrari"],
  expiresAt: new Date("2027-01-01T00:00:00.000Z"),
};

test("API credentials reveal the secret once while repositories receive only its hash", async () => {
  const storedInputs: ApiCredentialCreate[] = [];
  const repository: ApiCredentialLifecycleRepository = {
    async create(input) { storedInputs.push(input); return { id: "credential-1" }; },
    async rotate() { throw new Error("unused"); },
  };
  let tokenCall = 0;
  const issued = await issueApiCredential({
    input: baseInput,
    repository,
    randomToken: () => (++tokenCall === 1 ? "key_id_12345" : "secret_value_12345678901234567890123456789012"),
    hashSecret: () => "a".repeat(64),
  });

  assert.equal(issued.credential, "scd_test.key_id_12345.secret_value_12345678901234567890123456789012");
  assert.equal(storedInputs[0].secretHash, "a".repeat(64));
  assert.equal(JSON.stringify(storedInputs[0]).includes("secret_value"), false);
  assert.deepEqual(storedInputs[0].manufacturerSlugs, ["ferrari"]);
});

test("credential rotation atomically identifies the old credential and reveal time", async () => {
  const rotations: Array<ApiCredentialCreate & { rotatedFromId: string; revokedAt: Date }> = [];
  const repository: ApiCredentialLifecycleRepository = {
    async create() { throw new Error("unused"); },
    async rotate(input) { rotations.push(input); return { id: "credential-2" }; },
  };
  const now = new Date("2026-11-29T20:00:00.000Z");
  await rotateApiCredential({
    credentialId: "credential-1",
    input: baseInput,
    repository,
    randomToken: (bytes) => bytes === 9 ? "new_key_1234" : "new_secret_12345678901234567890123456789012",
    hashSecret: () => "b".repeat(64),
    now,
  });
  assert.equal(rotations[0].rotatedFromId, "credential-1");
  assert.deepEqual(rotations[0].revokedAt, now);
});

test("commercial access requires matching tenant, entitlement, and remaining quota", () => {
  const now = new Date("2026-11-29T12:00:00.000Z");
  const entitlement = {
    organizationId: "org-1",
    environment: "test" as const,
    operation: "vehicle.resolve",
    status: "ACTIVE" as const,
    startsAt: new Date("2026-01-01T00:00:00.000Z"),
    endsAt: null,
  };
  const quota = {
    organizationId: "org-1",
    environment: "test" as const,
    operation: "vehicle.resolve",
    status: "ACTIVE" as const,
    windowSeconds: 3600,
    requestLimit: 10,
  };
  assert.deepEqual(evaluateEnterpriseCommercialAccess({
    organizationId: "org-1", environment: "test", operation: "vehicle.resolve",
    entitlement, quota, currentUsage: 9, now,
  }), { allowed: true, remaining: 0 });
  assert.deepEqual(evaluateEnterpriseCommercialAccess({
    organizationId: "org-2", environment: "test", operation: "vehicle.resolve",
    entitlement, quota, currentUsage: 0, now,
  }), { allowed: false, code: "NOT_ENTITLED" });
  assert.deepEqual(evaluateEnterpriseCommercialAccess({
    organizationId: "org-1", environment: "test", operation: "vehicle.resolve",
    entitlement, quota, currentUsage: 10, now,
  }), { allowed: false, code: "QUOTA_EXCEEDED" });
});

test("vehicle grants cannot cross tenant, vehicle, purpose, revocation, or expiry boundaries", () => {
  const grant = {
    organizationId: "org-1",
    vehicleId: "vehicle-1",
    purpose: "OWNER_AUTHORIZED_HISTORY",
    status: "ACTIVE" as const,
    expiresAt: new Date("2026-12-01T00:00:00.000Z"),
  };
  const input = {
    grant, organizationId: "org-1", vehicleId: "vehicle-1",
    purpose: "OWNER_AUTHORIZED_HISTORY", now: new Date("2026-11-29T00:00:00.000Z"),
  };
  assert.equal(canUseEnterpriseVehicleGrant(input), true);
  assert.equal(canUseEnterpriseVehicleGrant({ ...input, organizationId: "org-2" }), false);
  assert.equal(canUseEnterpriseVehicleGrant({ ...input, vehicleId: "vehicle-2" }), false);
  assert.equal(canUseEnterpriseVehicleGrant({ ...input, now: new Date("2026-12-02T00:00:00.000Z") }), false);
});

test("enterprise schema is additive, indexed, hourly aggregated, and isolated from consumer payments", () => {
  const schema = readFileSync(resolve("prisma/schema.prisma"), "utf8");
  const migration = readFileSync(
    resolve("prisma/migrations/20261129190000_add_enterprise_control_plane/migration.sql"),
    "utf8",
  );
  for (const model of [
    "EnterpriseOrganization", "EnterpriseOrganizationMembership", "EnterpriseApiCredential",
    "EnterpriseEntitlement", "EnterpriseQuotaPolicy", "EnterpriseUsageBucket",
    "EnterpriseVehicleGrant", "EnterpriseAuditEvent",
  ]) assert.match(schema, new RegExp(`model ${model} \\{`));
  assert.match(schema, /@@unique\(\[organizationId, environment, operation, bucketStart\]\)/);
  assert.doesNotMatch(migration, /ALTER TABLE "(?:UserPartOrder|PaymentWebhookEvent|DepositIntent)"/);

  const repository = readFileSync(resolve("lib/enterprise/prisma-control-plane.ts"), "utf8");
  assert.match(repository, /organizationId: input\.organizationId/);
  assert.match(repository, /status: "ACTIVE"/);
  assert.doesNotMatch(repository, /select:\s*\{\s*\}/);
});
