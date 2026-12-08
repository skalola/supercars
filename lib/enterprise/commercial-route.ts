import "server-only";
import { NextResponse } from "next/server";
import { authorizeCommercialRequest, type CommercialPreflight, type EnterpriseUsageRepository } from "@/modules/enterprise/application/authorize-commercial-request";
import type { EnterpriseResource } from "@/modules/enterprise/domain/access-scopes";
import { requiredEnterpriseScope } from "@/modules/enterprise/domain/access-scopes";
import { enterpriseError } from "@/modules/enterprise/presentation/api-response";
import {
  enterpriseCommercialClients,
  enterpriseCommercialSecretVerifier,
  prismaEnterpriseUsageRepository,
  recordEnterpriseAudit,
} from "@/lib/enterprise/commercial-api-access";

export async function authorizeEnterpriseRoute({
  request,
  requestId,
  resource,
  operation,
  preflight,
  usage = prismaEnterpriseUsageRepository,
}: {
  request: Request;
  requestId: string;
  resource: EnterpriseResource;
  operation: string;
  preflight?: CommercialPreflight;
  usage?: EnterpriseUsageRepository;
}) {
  try {
    const result = await authorizeCommercialRequest({
      authorization: request.headers.get("authorization"),
      resource,
      operation,
      clients: enterpriseCommercialClients,
      usage,
      preflight,
      verifySecret: enterpriseCommercialSecretVerifier,
    });
    if (result.ok) return result;
    await recordEnterpriseAudit({
      requestId, principal: result.principal ?? null, method: request.method, route: new URL(request.url).pathname,
      resource, requiredScope: requiredEnterpriseScope(resource),
      outcome: result.status === 429 ? "RATE_LIMITED" : "DENIED", status: result.status,
    });
    const response = NextResponse.json(enterpriseError({
      requestId,
      code: result.code,
      message: commercialErrorMessage(result.code),
      retryable: result.status === 429 || result.status === 503,
    }), { status: result.status });
    if (result.status === 429) response.headers.set("Retry-After", "60");
    return response;
  } catch (error) {
    console.error("Enterprise control plane unavailable", { requestId, error });
    return NextResponse.json(enterpriseError({
      requestId,
      code: "CONTROL_PLANE_UNAVAILABLE",
      message: "Commercial authorization is temporarily unavailable.",
      retryable: true,
    }), { status: 503 });
  }
}

function commercialErrorMessage(code: string) {
  if (code === "IDEMPOTENCY_KEY_REUSED") return "Use a new Idempotency-Key for a different inquiry or follow-up.";
  if (code === "TEST_KEY_REQUIRED") return "Mechanic pilot review requires a sandbox credential.";
  if (code === "SANDBOX_FIXTURE_REQUIRED") return "Test credentials are limited to documented demonstration vehicles.";
  if (code === "MANUFACTURER_RESTRICTED") return "The credential does not permit this manufacturer.";
  if (code === "VEHICLE_NOT_RESOLVED") return "Evaluation requires one resolved catalog vehicle.";
  if (code === "INVALID_API_KEY") return "A valid API credential is required.";
  if (code === "INSUFFICIENT_SCOPE") return "The credential does not permit this operation.";
  if (code === "NOT_ENTITLED") return "This operation is not enabled for the organization.";
  if (code === "QUOTA_EXCEEDED") return "The request quota has been reached.";
  return "Commercial quota enforcement is temporarily unavailable.";
}
