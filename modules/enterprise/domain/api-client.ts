import { ENTERPRISE_SCOPES, type EnterpriseScope } from "./access-scopes";

export type EnterpriseEnvironment = "test" | "live";

export type EnterpriseApiClient = {
  id: string;
  keyId: string;
  tenantId: string;
  name: string;
  environment: EnterpriseEnvironment;
  secretHash: string;
  scopes: ReadonlyArray<EnterpriseScope>;
  manufacturerSlugs: ReadonlyArray<string>;
  active: boolean;
  expiresAt: Date | null;
};

export type EnterprisePrincipal = Omit<EnterpriseApiClient, "secretHash" | "active" | "expiresAt">;

export type ParsedEnterpriseCredential = {
  environment: EnterpriseEnvironment;
  keyId: string;
  secret: string;
};

export function parseEnterpriseAuthorizationHeader(
  authorization: string | null,
): ParsedEnterpriseCredential | null {
  const match = authorization?.match(/^Bearer\s+(scd_(test|live)\.([A-Za-z0-9_-]{8,64})\.([A-Za-z0-9_-]{32,128}))$/);
  if (!match) return null;
  return {
    environment: match[2] as EnterpriseEnvironment,
    keyId: match[3],
    secret: match[4],
  };
}

export function isEnterpriseScope(value: string): value is EnterpriseScope {
  return (ENTERPRISE_SCOPES as ReadonlyArray<string>).includes(value);
}

export function canAccessManufacturer(
  principal: EnterprisePrincipal,
  makeSlug: string,
) {
  return principal.manufacturerSlugs.includes("*")
    || principal.manufacturerSlugs.includes(makeSlug.trim().toLowerCase());
}
