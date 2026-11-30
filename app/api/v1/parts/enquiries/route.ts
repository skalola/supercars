import { NextResponse } from "next/server";
import { enterpriseCommercialClients, enterpriseCommercialSecretVerifier, recordEnterpriseAudit } from "@/lib/enterprise/commercial-api-access";
import { executeCommercialPartsEnquiry, PARTS_ENQUIRY_OPERATION } from "@/lib/enterprise/parts-enquiries";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";
import { authenticateEnterpriseRequest } from "@/modules/enterprise/application/authenticate-api-client";
import { requiredEnterpriseScope } from "@/modules/enterprise/domain/access-scopes";
import type { EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "@/modules/enterprise/presentation/api-response";

const resource = "PARTS_ENQUIRY_EXECUTION";
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  let principal: EnterprisePrincipal | null = null;
  const fail = async (code: string, message: string, status: number, retryAt?: Date | null) => {
    const responseHeaders = new Headers(headers);
    if (retryAt) responseHeaders.set("Retry-After", String(Math.max(1, Math.ceil((retryAt.getTime() - Date.now()) / 1000))));
    await recordEnterpriseAudit({ requestId, principal, method: "POST", route: "/api/v1/parts/enquiries", resource, requiredScope: requiredEnterpriseScope(resource), outcome: status === 429 ? "RATE_LIMITED" : status >= 500 ? "ERROR" : "DENIED", status });
    return NextResponse.json(enterpriseError({ requestId, code, message, retryable: status === 429 || status >= 500 }), { status, headers: responseHeaders });
  };
  try {
    const authentication = await authenticateEnterpriseRequest({ authorization: request.headers.get("authorization"), resource, repository: enterpriseCommercialClients, verifySecret: enterpriseCommercialSecretVerifier });
    if (!authentication.ok) return fail(authentication.code, authentication.status === 401 ? "A valid API credential is required." : "The credential lacks enquiry execution scope.", authentication.status);
    principal = authentication.principal;
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 8_192) return fail("REQUEST_TOO_LARGE", "The enquiry exceeds the request size limit.", 413);
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return fail("INVALID_JSON", "Supply a JSON enquiry.", 400); }
    const { metering, replayed, ...data } = await executeCommercialPartsEnquiry(principal, input, request.headers.get("Idempotency-Key"));
    const status = data.executionState === "RUNNING" || data.executionState === "CANCEL_REQUESTED" ? 202 : replayed ? 200 : 201;
    await recordEnterpriseAudit({ requestId, principal, method: "POST", route: "/api/v1/parts/enquiries", resource, requiredScope: requiredEnterpriseScope(resource), outcome: "ALLOWED", status });
    return NextResponse.json(enterpriseSuccess({ requestId, data: { ...data, replayed }, usage: { operation: PARTS_ENQUIRY_OPERATION, units: replayed ? 0 : 1, ...metering } }), { status, headers });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) {
      return fail(error.code, error.status >= 500 ? "Enquiry execution is temporarily unavailable." : error.code.toLowerCase().replaceAll("_", " ") + ".", error.status, error.retryAt);
    }
    console.error("Commercial parts enquiry failed", { requestId });
    return fail("ENQUIRY_UNAVAILABLE", "Enquiry execution is temporarily unavailable.", 503);
  }
}
