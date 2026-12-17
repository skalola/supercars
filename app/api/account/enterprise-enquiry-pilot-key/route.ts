import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasSameCredentialOrigin } from "@/lib/security/credential-origin";
import { issueEnquiryPilotKey, revokeEnquiryPilotKey } from "@/lib/enterprise/enquiry-pilot-credentials";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (!hasSameCredentialOrigin(request)) return NextResponse.json({ error: "ORIGIN_NOT_ALLOWED" }, { status: 403, headers });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401, headers });
  const id = request.headers.get("x-workspace-id") ?? undefined;
  if (id !== undefined && (!id || id.length > 128)) return NextResponse.json({ error: "INVALID_WORKSPACE" }, { status: 400, headers });
  const raw = await request.text();
  if (raw !== "issue" && raw !== "issue-ferrari" && raw !== "revoke") return NextResponse.json({ error: "INVALID_ACTION" }, { status: 400, headers });
  try {
    const result = raw === "revoke" ? await revokeEnquiryPilotKey(session.user.id, id) : await issueEnquiryPilotKey(session.user.id, raw === "issue-ferrari" ? "ferrari" : "civic", id);
    return NextResponse.json(result, { status: raw === "revoke" ? 200 : 201, headers });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) return NextResponse.json({ error: error.code }, { status: error.status, headers });
    throw error;
  }
}
