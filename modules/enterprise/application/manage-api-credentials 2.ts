import type { EnterpriseEnvironment } from "../domain/api-client";
import { isEnterpriseScope } from "../domain/api-client";
import type { EnterpriseScope } from "../domain/access-scopes";

export type ApiCredentialCreate = {
  organizationId: string;
  createdById: string | null;
  name: string;
  keyId: string;
  secretHash: string;
  environment: EnterpriseEnvironment;
  scopes: EnterpriseScope[];
  manufacturerSlugs: string[];
  expiresAt: Date | null;
};

export type IssuedApiCredential = {
  id: string;
  keyId: string;
  credential: string;
  environment: EnterpriseEnvironment;
  scopes: EnterpriseScope[];
  manufacturerSlugs: string[];
  expiresAt: Date | null;
};

export type ApiCredentialLifecycleRepository = {
  create(input: ApiCredentialCreate): Promise<{ id: string }>;
  rotate(input: ApiCredentialCreate & { rotatedFromId: string; revokedAt: Date }): Promise<{ id: string }>;
};

export async function issueApiCredential({
  input,
  repository,
  randomToken,
  hashSecret,
}: {
  input: Omit<ApiCredentialCreate, "keyId" | "secretHash">;
  repository: ApiCredentialLifecycleRepository;
  randomToken: (bytes: number) => string;
  hashSecret: (secret: string) => string;
}): Promise<IssuedApiCredential> {
  const prepared = prepareCredential(input, randomToken, hashSecret);
  const created = await repository.create(prepared.stored);
  return { id: created.id, ...prepared.revealed };
}

export async function rotateApiCredential({
  credentialId,
  input,
  repository,
  randomToken,
  hashSecret,
  now = new Date(),
}: {
  credentialId: string;
  input: Omit<ApiCredentialCreate, "keyId" | "secretHash">;
  repository: ApiCredentialLifecycleRepository;
  randomToken: (bytes: number) => string;
  hashSecret: (secret: string) => string;
  now?: Date;
}): Promise<IssuedApiCredential> {
  if (!credentialId.trim()) throw new Error("Credential id is required for rotation.");
  const prepared = prepareCredential(input, randomToken, hashSecret);
  const created = await repository.rotate({
    ...prepared.stored,
    rotatedFromId: credentialId,
    revokedAt: now,
  });
  return { id: created.id, ...prepared.revealed };
}

function prepareCredential(
  input: Omit<ApiCredentialCreate, "keyId" | "secretHash">,
  randomToken: (bytes: number) => string,
  hashSecret: (secret: string) => string,
) {
  const name = input.name.trim();
  if (!name || name.length > 100) throw new Error("Credential name is required and must be at most 100 characters.");
  if (!input.organizationId.trim()) throw new Error("Organization id is required.");
  if (input.scopes.length === 0 || !input.scopes.every(isEnterpriseScope)) {
    throw new Error("At least one valid enterprise scope is required.");
  }
  const scopes = [...new Set(input.scopes)];
  const manufacturerSlugs = [...new Set(input.manufacturerSlugs.map((slug) => slug.trim().toLowerCase()).filter(Boolean))];
  const keyId = randomToken(9);
  const secret = randomToken(32);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(keyId) || !/^[A-Za-z0-9_-]{32,128}$/.test(secret)) {
    throw new Error("Credential token generator returned an invalid value.");
  }
  const secretHash = hashSecret(secret);
  if (!/^[a-f0-9]{64}$/i.test(secretHash)) throw new Error("Credential secret hash must be SHA-256 hex.");
  return {
    stored: { ...input, name, keyId, secretHash: secretHash.toLowerCase(), scopes, manufacturerSlugs },
    revealed: {
      keyId,
      credential: `scd_${input.environment}.${keyId}.${secret}`,
      environment: input.environment,
      scopes,
      manufacturerSlugs,
      expiresAt: input.expiresAt,
    },
  };
}
