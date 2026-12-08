import "server-only";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashEnterpriseApiSecret } from "@/lib/enterprise/api-credentials";
import { isEnterpriseScope } from "@/modules/enterprise/domain/api-client";
import type { EnterpriseApiClientRepository } from "@/modules/enterprise/application/authenticate-api-client";
import type {
  ApiCredentialCreate,
  ApiCredentialLifecycleRepository,
} from "@/modules/enterprise/application/manage-api-credentials";

const credentialSelect = {
  id: true,
  keyId: true,
  organizationId: true,
  name: true,
  environment: true,
  secretHash: true,
  scopes: true,
  manufacturerSlugs: true,
  status: true,
  expiresAt: true,
  organization: { select: { status: true } },
} as const;

export const prismaEnterpriseApiClientRepository: EnterpriseApiClientRepository = {
  async findByKeyId(keyId) {
    const row = await prisma.enterpriseApiCredential.findUnique({
      where: { keyId },
      select: credentialSelect,
    });
    if (!row) return null;
    const environment = row.environment === "live" || row.environment === "test"
      ? row.environment
      : "test";
    const scopes = row.scopes.filter(isEnterpriseScope);
    return {
      id: row.id,
      keyId: row.keyId,
      tenantId: row.organizationId,
      name: row.name,
      environment,
      secretHash: row.secretHash,
      scopes,
      manufacturerSlugs: row.manufacturerSlugs,
      active: row.status === "ACTIVE"
        && row.organization.status === "ACTIVE"
        && environment === row.environment
        && scopes.length === row.scopes.length,
      expiresAt: row.expiresAt,
    };
  },
};

export const prismaApiCredentialLifecycleRepository: ApiCredentialLifecycleRepository = {
  async create(input) {
    return prisma.enterpriseApiCredential.create({ data: credentialData(input), select: { id: true } });
  },
  async rotate(input) {
    return prisma.$transaction(async (tx) => {
      const previous = await tx.enterpriseApiCredential.updateMany({
        where: {
          id: input.rotatedFromId,
          organizationId: input.organizationId,
          status: "ACTIVE",
        },
        data: { status: "REVOKED", revokedAt: input.revokedAt },
      });
      if (previous.count !== 1) throw new Error("Active credential was not found for this organization.");
      return tx.enterpriseApiCredential.create({
        data: { ...credentialData(input), rotatedFromId: input.rotatedFromId },
        select: { id: true },
      });
    });
  },
};

export function randomEnterpriseCredentialToken(bytes: number) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export const enterpriseCredentialCrypto = {
  randomToken: randomEnterpriseCredentialToken,
  hashSecret: hashEnterpriseApiSecret,
};

function credentialData(input: ApiCredentialCreate) {
  return {
    organizationId: input.organizationId,
    createdById: input.createdById,
    name: input.name,
    keyId: input.keyId,
    secretHash: input.secretHash,
    environment: input.environment,
    scopes: input.scopes,
    manufacturerSlugs: input.manufacturerSlugs,
    expiresAt: input.expiresAt,
  };
}
