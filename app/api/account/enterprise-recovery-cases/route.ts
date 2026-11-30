import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { persistRecoveryCases } from "@/lib/enterprise/recovery-cases";
import { PARTNER_IMPORT_MAX_BYTES, previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";
import { planRecoveryCases } from "@/modules/demand-recovery/domain/recovery-case-planner";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > PARTNER_IMPORT_MAX_BYTES) return NextResponse.json({ error: "IMPORT_TOO_LARGE" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!isRecord(body) || typeof body.organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const membership = await getPartnerImportMembership(session.user.id, body.organizationId);
  if (!membership) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  const preview = previewPartnerImport(body);
  if (!preview.valid) return NextResponse.json({ error: "IMPORT_VALIDATION_FAILED", issues: preview.issues }, { status: 422 });
  const cases = planRecoveryCases(body);
  try {
    const saved = await persistRecoveryCases({ organizationId: body.organizationId, actorUserId: session.user.id, source: body, cases });
    return NextResponse.json({ savedCount: saved.length, cases: saved, execution: "BLOCKED" });
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : null;
    if (["PILOT_PROTOCOL_NOT_ACTIVE", "PILOT_COHORT_IMMUTABLE"].includes(code ?? "")) return NextResponse.json({ error: code }, { status: 409 });
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
