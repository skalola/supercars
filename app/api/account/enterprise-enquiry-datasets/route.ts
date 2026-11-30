import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { saveEnquiryDataset } from "@/lib/enterprise/parts-enquiries";
import { RecoveryAgentRunError } from "@/lib/enterprise/recovery-agent-runs";
import { PARTNER_IMPORT_MAX_BYTES } from "@/modules/demand-recovery/domain/partner-import";

const headers = { "Cache-Control": "private, no-store" };
const schema = z.strictObject({ organizationId: z.string().min(1).max(160), name: z.string(), sourceReference: z.string(), source: z.unknown() });

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401, headers });
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > PARTNER_IMPORT_MAX_BYTES) return NextResponse.json({ error: "IMPORT_TOO_LARGE" }, { status: 413, headers });
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400, headers }); }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "DATASET_INPUT_INVALID" }, { status: 400, headers });
  const { organizationId, ...dataset } = parsed.data;
  try {
    const revision = await saveEnquiryDataset({ actorUserId: session.user.id, organizationId }, dataset);
    return NextResponse.json(revision, { status: 201, headers });
  } catch (error) {
    if (error instanceof RecoveryAgentRunError) return NextResponse.json({ error: error.code, ...("issues" in error ? { issues: error.issues } : {}) }, { status: error.status, headers });
    throw error;
  }
}
