import { flushAgentMeterEvents } from "@/lib/enterprise/agent-billing-meter";
import { reportServerError } from "@/lib/observability/error-reporting";
import { isAuthorizedCronRequest } from "@/lib/security/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) return Response.json({ error: "Unauthorized cron request." }, { status: 401 });
  try {
    const result = await flushAgentMeterEvents();
    return Response.json(result, { status: result.failed ? 503 : 200 });
  } catch (error) {
    reportServerError(error, { route: "/api/cron/agent-billing-usage" });
    return Response.json({ error: "Agent meter reconciliation failed." }, { status: 500 });
  }
}
