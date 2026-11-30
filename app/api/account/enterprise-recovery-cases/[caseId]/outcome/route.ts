import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { recordRecoveryOutcome } from "@/lib/enterprise/recovery-pilot-measurement";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";
import { parsePilotOutcome } from "@/modules/demand-recovery/domain/pilot-measurement";

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const membership = await getPartnerImportMembership(session.user.id, body.organizationId);
  if (!membership) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  if (!canApproveRecoveryCase(membership.role)) return NextResponse.json({ error: "APPROVER_ROLE_REQUIRED" }, { status: 403 });
  const parsed = parsePilotOutcome(body);
  if (!parsed) return NextResponse.json({ error: "INVALID_OUTCOME" }, { status: 400 });
  try {
    const outcome = await recordRecoveryOutcome({ organizationId: body.organizationId, recoveryCaseId: (await params).caseId, actorUserId: session.user.id, ...parsed });
    return NextResponse.json({ outcome, attribution: "PARTNER_REPORTED", externalExecution: "BLOCKED" }, { status: 201 });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : null;
    if (code === "CASE_NOT_FOUND") return NextResponse.json({ error: code }, { status: 404 });
    if (code === "CASE_NOT_APPROVED") return NextResponse.json({ error: code }, { status: 409 });
    if (code === "P2002") return NextResponse.json({ error: "OUTCOME_ALREADY_RECORDED" }, { status: 409 });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
