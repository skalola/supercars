import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { canPreviewPartnerImport } from "@/lib/enterprise/partner-import-access";
import { PARTNER_IMPORT_MAX_BYTES, previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > PARTNER_IMPORT_MAX_BYTES) return NextResponse.json({ error: "IMPORT_TOO_LARGE" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as { organizationId?: unknown }).organizationId !== "string") return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });
  const organizationId = (body as { organizationId: string }).organizationId;
  if (!(await canPreviewPartnerImport(session.user.id, organizationId))) return NextResponse.json({ error: "ORGANIZATION_ACCESS_DENIED" }, { status: 403 });
  return NextResponse.json(previewPartnerImport(body));
}
