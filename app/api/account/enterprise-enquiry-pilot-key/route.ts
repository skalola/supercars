import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { issueEnquiryPilotKey, revokeEnquiryPilotKey } from "@/lib/enterprise/enquiry-pilot-credentials";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "ORIGIN_NOT_ALLOWED" }, { status: 403, headers });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401, headers });
  const raw = await request.text();
  if (raw !== "issue" && raw !== "revoke") return NextResponse.json({ error: "INVALID_ACTION" }, { status: 400, headers });
  try {
    const result = raw === "issue" ? await issueEnquiryPilotKey(session.user.id) : await revokeEnquiryPilotKey(session.user.id);
    return NextResponse.json(result, { status: raw === "issue" ? 201 : 200, headers });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) return NextResponse.json({ error: error.code }, { status: error.status, headers });
    throw error;
  }
}
