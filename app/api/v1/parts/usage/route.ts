import { enterpriseCommercialClients, enterpriseCommercialSecretVerifier } from "@/lib/enterprise/commercial-api-access";
import { getPartsBillingReport } from "@/lib/enterprise/parts-billing";
import { authenticateEnterpriseRequest } from "@/modules/enterprise/application/authenticate-api-client";
import { ENTERPRISE_API_VERSION, enterpriseError, enterpriseRequestId } from "@/modules/enterprise/presentation/api-response";
import { currentPartsBillingMonth, partsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  const auth = await authenticateEnterpriseRequest({
    authorization: request.headers.get("authorization"),
    resource: "PARTS_USAGE_REPORT",
    repository: enterpriseCommercialClients,
    verifySecret: enterpriseCommercialSecretVerifier,
  });
  if (!auth.ok) return Response.json(enterpriseError({
    requestId, code: auth.code, message: "A live API key with parts:usage:read scope is required.",
  }), { status: auth.status, headers });
  if (auth.principal.environment !== "live") return Response.json(enterpriseError({
    requestId, code: "LIVE_CREDENTIAL_REQUIRED", message: "A live API credential is required.",
  }), { status: 403, headers });
  const params = new URL(request.url).searchParams;
  const month = partsBillingMonth(params.get("month") ?? currentPartsBillingMonth());
  if (!month || params.has("organizationId")) return Response.json(enterpriseError({
    requestId, code: "INVALID_REPORT_FILTER", message: "Supply a UTC billing month as YYYY-MM. Organization is resolved from your credential.",
  }), { status: 400, headers });
  try {
    const report = await getPartsBillingReport(auth.principal.tenantId, month);
    return Response.json({
      requestId, apiVersion: ENTERPRISE_API_VERSION,
      data: {
        month: report.month, mode: report.mode, statement: report.statement,
        waivedRuns: report.waivedRuns, recorded: report.recorded, unsupportedRates: report.unsupportedRates,
      },
    }, { headers });
  } catch {
    return Response.json(enterpriseError({
      requestId, code: "REPORT_UNAVAILABLE", message: "The usage report is temporarily unavailable.", retryable: true,
    }), { status: 503, headers });
  }
}
