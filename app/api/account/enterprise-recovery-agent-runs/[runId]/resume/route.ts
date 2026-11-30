import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, resumeRecoveryAgent } from "@/lib/enterprise/recovery-agent-runs";

export async function POST(request: Request, { params }: { params: Promise<{ runId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string" || typeof body.idempotencyKey !== "string" || typeof body.answer !== "string") return NextResponse.json({ error: "CLARIFICATION_INPUT_INVALID" }, { status: 400 });
  if (!(await getPartnerImportMembership(session.user.id, body.organizationId))) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  try {
    const run = await resumeRecoveryAgent({ organizationId: body.organizationId, actorUserId: session.user.id, parentRunId: (await params).runId, idempotencyKey: body.idempotencyKey, answer: body.answer });
    return NextResponse.json(run, { status: run.replayed ? 200 : 201 });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) return NextResponse.json({ error: error.code, retryAt: error.retryAt?.toISOString() ?? null }, { status: error.status });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
