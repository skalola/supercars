import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { createManualRecoveryHandoff } from "@/lib/enterprise/recovery-manual-handoff";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";
import { parseManualHandoffRequest } from "@/modules/demand-recovery/domain/manual-handoff";

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const membership = await getPartnerImportMembership(session.user.id, body.organizationId);
  if (!membership) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  if (!canApproveRecoveryCase(membership.role)) return NextResponse.json({ error: "APPROVER_ROLE_REQUIRED" }, { status: 403 });
  const parsed = parseManualHandoffRequest(body);
  if (!parsed) return NextResponse.json({ error: "INVALID_HANDOFF_REQUEST" }, { status: 400 });
  try {
    const result = await createManualRecoveryHandoff({ organizationId: body.organizationId, recoveryCaseId: (await params).caseId, actorUserId: session.user.id, ...parsed });
    return NextResponse.json({ ...result, externalDelivery: "DISABLED", execution: "BLOCKED" }, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : null;
    if (code === "DRAFT_NOT_FOUND") return NextResponse.json({ error: code }, { status: 404 });
    if (["DRAFT_EXPIRED", "HANDOFF_NOT_AUTHORIZED", "HANDOFF_INTEGRITY_FAILED", "IDEMPOTENCY_CONFLICT"].includes(code ?? "")) return NextResponse.json({ error: code }, { status: 409 });
    if (code === "P2002") return NextResponse.json({ error: "HANDOFF_ALREADY_CREATED" }, { status: 409 });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
