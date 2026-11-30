import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { getRecoveryPilotMetrics } from "@/lib/enterprise/recovery-pilot-measurement";
import { parsePilotPeriod } from "@/modules/demand-recovery/domain/pilot-measurement";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const url = new URL(request.url);
  const organizationId = url.searchParams.get("organizationId");
  if (!organizationId) return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  if (!(await getPartnerImportMembership(session.user.id, organizationId))) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  const metrics = await getRecoveryPilotMetrics(organizationId, parsePilotPeriod(url.searchParams.get("period")));
  return NextResponse.json(metrics, { headers: { "cache-control": "private, no-store" } });
}
