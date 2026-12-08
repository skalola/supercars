import type { EnterpriseApiClientRepository, EnterpriseSecretVerifier } from "./authenticate-api-client";
import { authenticateEnterpriseRequest } from "./authenticate-api-client";
import type { EnterprisePrincipal } from "../domain/api-client";
import type { EnterpriseResource } from "../domain/access-scopes";

export type EnterpriseUsageReservation = {
  allowed: true;
  units?: 0 | 1;
  remaining: number;
  resetsAt: Date;
} | {
  allowed: false;
  code: "NOT_ENTITLED" | "QUOTA_UNAVAILABLE" | "QUOTA_EXCEEDED" | "IDEMPOTENCY_KEY_REUSED";
};

const reservationStatus = {
  NOT_ENTITLED: 403,
  QUOTA_UNAVAILABLE: 503,
  QUOTA_EXCEEDED: 429,
  IDEMPOTENCY_KEY_REUSED: 409,
} as const;

export type EnterpriseUsageRepository = {
  reserve(principal: EnterprisePrincipal, operation: string, now: Date): Promise<EnterpriseUsageReservation>;
};

export type CommercialAuthorizationResult =
  | { ok: true; principal: EnterprisePrincipal; units?: 0 | 1; remaining: number; resetsAt: Date }
  | { ok: false; status: 401 | 403 | 409 | 422 | 429 | 503; code: string; requiredScope?: string; principal?: EnterprisePrincipal };

export type CommercialPreflight = (principal: EnterprisePrincipal) => Promise<
  Extract<CommercialAuthorizationResult, { ok: false }> | undefined
>;

export async function authorizeCommercialRequest({
  authorization,
  resource,
  operation,
  clients,
  usage,
  verifySecret,
  preflight,
  now = new Date(),
}: {
  authorization: string | null;
  resource: EnterpriseResource;
  operation: string;
  clients: EnterpriseApiClientRepository;
  usage: EnterpriseUsageRepository;
  verifySecret: EnterpriseSecretVerifier;
  preflight?: CommercialPreflight;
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

  const denied = await preflight?.(authentication.principal);
  if (denied) return { ...denied, principal: authentication.principal };

  const reservation = await usage.reserve(authentication.principal, operation, now);
  if (!reservation.allowed) {
    return {
      ok: false,
      principal: authentication.principal,
      status: reservationStatus[reservation.code],
      code: reservation.code,
    };
  }
  return { ok: true, principal: authentication.principal, ...reservation };
}
