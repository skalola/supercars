import type { EnterpriseApiClientRepository, EnterpriseSecretVerifier } from "./authenticate-api-client";
import { authenticateEnterpriseRequest } from "./authenticate-api-client";
import type { EnterprisePrincipal } from "../domain/api-client";
import type { EnterpriseResource } from "../domain/access-scopes";

export type EnterpriseUsageReservation = {
  allowed: true;
  remaining: number;
  resetsAt: Date;
} | {
  allowed: false;
  code: "NOT_ENTITLED" | "QUOTA_UNAVAILABLE" | "QUOTA_EXCEEDED";
};

export type EnterpriseUsageRepository = {
  reserve(principal: EnterprisePrincipal, operation: string, now: Date): Promise<EnterpriseUsageReservation>;
};

export type CommercialAuthorizationResult =
  | { ok: true; principal: EnterprisePrincipal; remaining: number; resetsAt: Date }
  | { ok: false; status: 401 | 403 | 429 | 503; code: string; requiredScope?: string };

export async function authorizeCommercialRequest({
  authorization,
  resource,
  operation,
  clients,
  usage,
  verifySecret,
  now = new Date(),
}: {
  authorization: string | null;
  resource: EnterpriseResource;
  operation: string;
  clients: EnterpriseApiClientRepository;
  usage: EnterpriseUsageRepository;
  verifySecret: EnterpriseSecretVerifier;
  now?: Date;
}): Promise<CommercialAuthorizationResult> {
  const authentication = await authenticateEnterpriseRequest({
    authorization,
    resource,
    repository: clients,
    verifySecret,
    now,
  });
  if (!authentication.ok) return authentication;

  const reservation = await usage.reserve(authentication.principal, operation, now);
  if (!reservation.allowed) {
    return {
      ok: false,
      status: reservation.code === "QUOTA_EXCEEDED" ? 429 : reservation.code === "NOT_ENTITLED" ? 403 : 503,
      code: reservation.code,
    };
  }
  return { ok: true, principal: authentication.principal, ...reservation };
}
