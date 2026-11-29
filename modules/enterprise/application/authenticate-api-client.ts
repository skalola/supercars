import type {
  EnterpriseApiClient,
  EnterprisePrincipal,
} from "../domain/api-client";
import { parseEnterpriseAuthorizationHeader } from "../domain/api-client";
import type { EnterpriseResource } from "../domain/access-scopes";
import {
  canAccessEnterpriseResource,
  requiredEnterpriseScope,
} from "../domain/access-scopes";

export type EnterpriseApiClientRepository = {
  findByKeyId(keyId: string): Promise<EnterpriseApiClient | null>;
};

export type EnterpriseSecretVerifier = (
  secret: string,
  expectedHash: string | null,
) => boolean;

export type EnterpriseAuthenticationResult =
  | { ok: true; principal: EnterprisePrincipal }
  | {
      ok: false;
      status: 401 | 403;
      code: "INVALID_API_KEY" | "INSUFFICIENT_SCOPE";
      requiredScope?: string;
    };

export async function authenticateEnterpriseRequest({
  authorization,
  resource,
  repository,
  verifySecret,
  now = new Date(),
}: {
  authorization: string | null;
  resource: EnterpriseResource;
  repository: EnterpriseApiClientRepository;
  verifySecret: EnterpriseSecretVerifier;
  now?: Date;
}): Promise<EnterpriseAuthenticationResult> {
  const credential = parseEnterpriseAuthorizationHeader(authorization);
  if (!credential) return invalidApiKey();

  const client = await repository.findByKeyId(credential.keyId);
  const secretMatches = verifySecret(credential.secret, client?.secretHash ?? null);
  if (
    !client
    || !secretMatches
    || !client.active
    || client.environment !== credential.environment
    || (client.expiresAt !== null && client.expiresAt <= now)
  ) {
    return invalidApiKey();
  }

  if (!canAccessEnterpriseResource(client.scopes, resource)) {
    return {
      ok: false,
      status: 403,
      code: "INSUFFICIENT_SCOPE",
      requiredScope: requiredEnterpriseScope(resource),
    };
  }

  const principal: EnterprisePrincipal = {
    id: client.id,
    keyId: client.keyId,
    tenantId: client.tenantId,
    name: client.name,
    environment: client.environment,
    scopes: client.scopes,
    manufacturerSlugs: client.manufacturerSlugs,
  };
  return { ok: true, principal };
}

function invalidApiKey(): EnterpriseAuthenticationResult {
  return { ok: false, status: 401, code: "INVALID_API_KEY" };
}
