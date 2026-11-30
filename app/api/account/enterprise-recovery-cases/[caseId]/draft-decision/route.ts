import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { decideInternalRecoveryDraft } from "@/lib/enterprise/recovery-draft-quotes";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";
import { parseDraftDecision } from "@/modules/demand-recovery/domain/draft-lifecycle";

export async function POST(request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const membership = await getPartnerImportMembership(session.user.id, body.organizationId);
  if (!membership) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  if (!canApproveRecoveryCase(membership.role)) return NextResponse.json({ error: "APPROVER_ROLE_REQUIRED" }, { status: 403 });
  const parsed = parseDraftDecision(body);
  if (!parsed) return NextResponse.json({ error: "INVALID_DRAFT_DECISION" }, { status: 400 });
  try {
    const result = await decideInternalRecoveryDraft({ organizationId: body.organizationId, recoveryCaseId: (await params).caseId, actorUserId: session.user.id, ...parsed });
    return NextResponse.json({ ...result, externalDelivery: "DISABLED", execution: "BLOCKED" });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : null;
    if (code === "DRAFT_NOT_FOUND") return NextResponse.json({ error: code }, { status: 404 });
    if (["DRAFT_EXPIRED", "DRAFT_DECISION_CONFLICT", "IDEMPOTENCY_CONFLICT"].includes(code ?? "")) return NextResponse.json({ error: code }, { status: 409 });
    if (code === "P2002") return NextResponse.json({ error: "IDEMPOTENCY_CONFLICT" }, { status: 409 });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
