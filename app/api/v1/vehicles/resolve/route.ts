import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeEnterpriseRoute } from "@/lib/enterprise/commercial-route";
import { recordEnterpriseAudit } from "@/lib/enterprise/commercial-api-access";
import { prismaVehicleCatalogResolver, nhtsaVinIdentityProvider } from "@/lib/vehicles/vehicle-resolution-adapters";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { canAccessManufacturer } from "@/modules/enterprise/domain/api-client";
import type { EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import { canResolveSandboxVehicle } from "@/modules/enterprise/domain/sandbox-policy";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "@/modules/enterprise/presentation/api-response";

const requestSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("VIN"), vin: z.string().trim().min(1).max(32) }).strict(),
  z.object({
    mode: z.literal("MODEL"), make: z.string().trim().min(1).max(100), model: z.string().trim().min(1).max(140),
    year: z.number().int().min(1886).max(2200).optional(), variant: z.string().trim().max(140).optional(),
  }).strict(),
]);

export function GET() {
  return NextResponse.json({
    name: "SupercarDash Vehicle Resolution API",
    endpoint: "/api/v1/vehicles/resolve",
    method: "POST",
    authentication: "Authorization: Bearer <API_KEY>",
    contentType: "application/json",
    example: { mode: "VIN", vin: "ZFFEW59A080159742" },
    documentation: "https://developers.supercardash.com/docs",
    playground: "https://developers.supercardash.com/playground",
  });
}

export async function POST(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  const access = await authorizeEnterpriseRoute({ request, requestId, resource: "VEHICLE_RESOLUTION", operation: "vehicle.resolve" });
  if (access instanceof Response) return access;

  const parsed = requestSchema.safeParse(await safeJson(request));
  if (!parsed.success) {
    await audit(request, requestId, access.principal, "DENIED", 400);
    return NextResponse.json(enterpriseError({
      requestId, code: "INVALID_REQUEST", message: "The vehicle resolution request is invalid.",
      fieldIssues: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    }), { status: 400 });
  }
  if (!canResolveSandboxVehicle(access.principal.environment, parsed.data)) {
    await audit(request, requestId, access.principal, "DENIED", 403);
    return NextResponse.json(enterpriseError({
      requestId,
      code: "SANDBOX_FIXTURE_REQUIRED",
      message: "Test credentials are limited to the documented demonstration vehicles.",
    }), { status: 403 });
  }

  const { resolution } = await resolveVehicle({
    request: parsed.data,
    catalog: prismaVehicleCatalogResolver,
    vinProvider: nhtsaVinIdentityProvider,
  });
  if (resolution.candidates.some((candidate) => !canAccessManufacturer(access.principal, candidate.makeSlug))) {
    await audit(request, requestId, access.principal, "DENIED", 403);
    return NextResponse.json(enterpriseError({
      requestId, code: "MANUFACTURER_RESTRICTED", message: "The credential does not permit this manufacturer.",
    }), { status: 403 });
  }

  await audit(request, requestId, access.principal, "ALLOWED", 200);
  return NextResponse.json(enterpriseSuccess({
    requestId,
    data: resolution,
    evidence: resolution.evidence,
    unresolvedAttributes: resolution.unresolvedAttributes,
    warnings: resolution.status === "RESOLVED" ? [] : [`Resolution status: ${resolution.status}`],
    usage: { operation: "vehicle.resolve", units: 1, remaining: access.remaining, resetsAt: access.resetsAt.toISOString() },
  }));
}

async function safeJson(request: Request) {
  try { return await request.json(); } catch { return null; }
}

function audit(request: Request, requestId: string, principal: EnterprisePrincipal, outcome: "ALLOWED" | "DENIED", status: number) {
  return recordEnterpriseAudit({
    requestId, principal, method: request.method, route: new URL(request.url).pathname,
    resource: "VEHICLE_RESOLUTION", requiredScope: "vehicle:resolve", outcome, status,
  });
}
