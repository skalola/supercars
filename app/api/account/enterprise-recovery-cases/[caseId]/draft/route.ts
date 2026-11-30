import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { createInternalRecoveryDraft } from "@/lib/enterprise/recovery-draft-quotes";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const membership = await getPartnerImportMembership(session.user.id, body.organizationId);
  if (!membership) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  if (!canApproveRecoveryCase(membership.role)) return NextResponse.json({ error: "APPROVER_ROLE_REQUIRED" }, { status: 403 });
  try {
    const result = await createInternalRecoveryDraft({ organizationId: body.organizationId, recoveryCaseId: (await params).caseId, actorUserId: session.user.id });
    return NextResponse.json({ ...result, externalExecution: "BLOCKED" }, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : null;
    if (code === "CASE_NOT_FOUND") return NextResponse.json({ error: code }, { status: 404 });
    if (code === "CURRENT_APPROVAL_REQUIRED" || code === "DRAFT_REVALIDATION_FAILED") return NextResponse.json({ error: code }, { status: 409 });
    if (code === "P2002") return NextResponse.json({ error: "DRAFT_ALREADY_EXISTS" }, { status: 409 });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
