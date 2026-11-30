import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, runRecoveryAgent } from "@/lib/enterprise/recovery-agent-runs";
import { PARTNER_IMPORT_MAX_BYTES } from "@/modules/demand-recovery/domain/partner-import";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > PARTNER_IMPORT_MAX_BYTES) return NextResponse.json({ error: "IMPORT_TOO_LARGE" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string" || typeof body.idempotencyKey !== "string") return NextResponse.json({ error: "RUN_INPUT_INVALID" }, { status: 400 });
  if (!(await getPartnerImportMembership(session.user.id, body.organizationId))) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  try {
    const run = await runRecoveryAgent({ organizationId: body.organizationId, actorUserId: session.user.id, idempotencyKey: body.idempotencyKey, source: body.source });
    return NextResponse.json(run, { status: run.replayed ? 200 : 201 });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) return NextResponse.json({ error: error.code, retryAt: error.retryAt?.toISOString() ?? null, ...(hasIssues(error) ? { issues: error.issues } : {}) }, { status: error.status });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
function hasIssues(value: unknown): value is { issues: unknown } { return Boolean(value && typeof value === "object" && "issues" in value); }
