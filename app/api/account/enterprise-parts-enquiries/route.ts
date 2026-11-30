import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { executePartsEnquiry, getEnquiryConversation } from "@/lib/enterprise/parts-enquiries";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";
import { PARTNER_IMPORT_MAX_BYTES } from "@/modules/demand-recovery/domain/partner-import";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  return withActor(request, async (actor) => {
    const id = new URL(request.url).searchParams.get("conversationId");
    if (!id || id.length > 160) return NextResponse.json({ error: "CONVERSATION_ID_REQUIRED" }, { status: 400, headers });
    return NextResponse.json(await getEnquiryConversation(actor, id), { headers });
  });
}

export async function POST(request: Request) {
  return withActor(request, async (actor) => {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > PARTNER_IMPORT_MAX_BYTES) return NextResponse.json({ error: "IMPORT_TOO_LARGE" }, { status: 413, headers });
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400, headers }); }
    const result = await executePartsEnquiry(actor, input, request.headers.get("Idempotency-Key"));
    return NextResponse.json(result, { status: result.replayed ? 200 : 201, headers });
  });
}

async function withActor(request: Request, action: (actor: { actorUserId: string; organizationId: string }) => Promise<NextResponse>) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401, headers });
  const organizationId = new URL(request.url).searchParams.get("organizationId");
  if (!organizationId || organizationId.length > 160) return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400, headers });
  try {
    return await action({ actorUserId: session.user.id, organizationId });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) {
      const responseHeaders = new Headers(headers);
      if (error.retryAt) responseHeaders.set("Retry-After", String(Math.max(1, Math.ceil((error.retryAt.getTime() - Date.now()) / 1000))));
      return NextResponse.json({
        error: error.code, retryAt: error.retryAt?.toISOString() ?? null, allowance: error.allowance, runRecorded: error.runRecorded,
      }, { status: error.status, headers: responseHeaders });
    }
    throw error;
  }
}
