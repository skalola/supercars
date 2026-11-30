import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { configureRecoveryPilotProtocol } from "@/lib/enterprise/recovery-pilot-protocol";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";
import { parsePilotProtocol } from "@/modules/demand-recovery/domain/pilot-protocol";

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const membership = await getPartnerImportMembership(session.user.id, body.organizationId);
  if (!membership) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  if (!canApproveRecoveryCase(membership.role)) return NextResponse.json({ error: "APPROVER_ROLE_REQUIRED" }, { status: 403 });
  const parsed = parsePilotProtocol(body);
  if (!parsed) return NextResponse.json({ error: "INVALID_PILOT_PROTOCOL" }, { status: 400 });
  try {
    const protocol = await configureRecoveryPilotProtocol({ organizationId: body.organizationId, actorUserId: session.user.id, ...parsed });
    return NextResponse.json({ protocol, billingActivation: "NOT_REQUESTED", externalExecution: "BLOCKED" });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : null;
    if (code === "PILOT_PROTOCOL_NOT_FOUND") return NextResponse.json({ error: code }, { status: 404 });
    if (code === "PILOT_PROTOCOL_CONFLICT") return NextResponse.json({ error: code }, { status: 409 });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
