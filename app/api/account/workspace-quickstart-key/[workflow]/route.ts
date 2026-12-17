import { auth } from "@/auth";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";
import { issueWorkspaceQuickstartKey, revokeWorkspaceQuickstartKey } from "@/lib/enterprise/service-shop-sandbox";
import { hasSameCredentialOrigin } from "@/lib/security/credential-origin";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request, { params }: { params: Promise<{ workflow: string }> }) {
  if (!hasSameCredentialOrigin(request)) return Response.json({ error: "ORIGIN_NOT_ALLOWED" }, { status: 403, headers });
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401, headers });
  const { workflow } = await params;
  if (workflow !== "vehicle" && workflow !== "fitment") {
    return Response.json({ error: "UNKNOWN_WORKFLOW" }, { status: 404, headers });
  }
  const id = request.headers.get("x-workspace-id") ?? undefined;
  if (id !== undefined && (!id || id.length > 128)) return Response.json({error:"INVALID_WORKSPACE"}, {status:400,headers});
  const action = await request.text();
  if (action !== "issue" && action !== "revoke") return Response.json({ error: "INVALID_ACTION" }, { status: 400, headers });
  try {
    const result = action === "issue"
      ? await issueWorkspaceQuickstartKey(session.user.id, workflow, id)
      : await revokeWorkspaceQuickstartKey(session.user.id, workflow, id);
    return Response.json(result, { status: action === "issue" ? 201 : 200, headers });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) return Response.json({ error: error.code }, { status: error.status, headers });
    throw error;
  }
}
