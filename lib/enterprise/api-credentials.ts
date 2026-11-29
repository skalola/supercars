import crypto from "node:crypto";
import type { EnterpriseApiClient } from "@/modules/enterprise/domain/api-client";
import { isEnterpriseScope } from "@/modules/enterprise/domain/api-client";
import type { EnterpriseApiClientRepository } from "@/modules/enterprise/application/authenticate-api-client";

const DUMMY_HASH = crypto.createHash("sha256").update("invalid-enterprise-key").digest("hex");

export function verifyEnterpriseApiSecret(secret: string, expectedHash: string | null) {
  const actual = Buffer.from(hashEnterpriseApiSecret(secret), "hex");
  const expected = Buffer.from(expectedHash?.toLowerCase() ?? DUMMY_HASH, "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}

export function hashEnterpriseApiSecret(secret: string) {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

export function createEnvironmentEnterpriseClientRepository(
  serialized = process.env.ENTERPRISE_API_CLIENTS_JSON,
): EnterpriseApiClientRepository {
  const clients = parseEnterpriseApiClients(serialized);
  const byKeyId = new Map(clients.map((client) => [client.keyId, client]));
  return {
    async findByKeyId(keyId) {
      return byKeyId.get(keyId) ?? null;
    },
  };
}

export function parseEnterpriseApiClients(serialized: string | undefined): EnterpriseApiClient[] {
  if (!serialized?.trim()) return [];
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    throw new Error("ENTERPRISE_API_CLIENTS_JSON must be valid JSON.");
  }
  if (!Array.isArray(value)) throw new Error("ENTERPRISE_API_CLIENTS_JSON must be an array.");
  const clients = value.map(parseClient);
  if (new Set(clients.map((client) => client.keyId)).size !== clients.length) {
    throw new Error("ENTERPRISE_API_CLIENTS_JSON contains duplicate key ids.");
  }
  return clients;
}

function parseClient(value: unknown): EnterpriseApiClient {
  if (!value || typeof value !== "object") throw invalidClient();
  const client = value as Record<string, unknown>;
  const scopes = stringArray(client.scopes);
  if (!scopes.every(isEnterpriseScope)) throw invalidClient();
  const environment = client.environment;
  const secretHash = text(client.secretHash);
  const expiresAt = client.expiresAt === null || client.expiresAt === undefined
    ? null
    : new Date(text(client.expiresAt));
  if (
    (environment !== "test" && environment !== "live")
    || !/^[A-Za-z0-9_-]{8,64}$/.test(text(client.keyId))
    || !/^[a-f0-9]{64}$/i.test(secretHash)
    || (expiresAt !== null && Number.isNaN(expiresAt.getTime()))
  ) throw invalidClient();

  return {
    id: text(client.id),
    keyId: text(client.keyId),
    tenantId: text(client.tenantId),
    name: text(client.name),
    environment,
    secretHash: secretHash.toLowerCase(),
    scopes,
    manufacturerSlugs: stringArray(client.manufacturerSlugs).map((slug) => slug.toLowerCase()),
    active: client.active === true,
    expiresAt,
  };
}

function text(value: unknown) {
  if (typeof value !== "string" || !value.trim()) throw invalidClient();
  return value.trim();
}

function stringArray(value: unknown) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !item.trim())) {
    throw invalidClient();
  }
  return value.map((item) => (item as string).trim());
}

function invalidClient() {
  return new Error("ENTERPRISE_API_CLIENTS_JSON contains an invalid client.");
}
