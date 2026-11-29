import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeEnterpriseRoute } from "@/lib/enterprise/commercial-route";
import { recordEnterpriseAudit } from "@/lib/enterprise/commercial-api-access";
import { findEnterpriseFitmentPart } from "@/lib/parts/enterprise-fitment";
import { prismaVehicleCatalogResolver, nhtsaVinIdentityProvider } from "@/lib/vehicles/vehicle-resolution-adapters";
import { canAccessManufacturer } from "@/modules/enterprise/domain/api-client";
import { canResolveSandboxVehicle } from "@/modules/enterprise/domain/sandbox-policy";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "@/modules/enterprise/presentation/api-response";
import { evaluatePartFitment } from "@/modules/parts-intelligence/domain/fitment";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";

const vehicleSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("VIN"), vin: z.string().trim().min(1).max(32) }).strict(),
  z.object({ mode: z.literal("MODEL"), make: z.string().trim().min(1).max(100), model: z.string().trim().min(1).max(140), year: z.number().int().min(1886).max(2200).optional(), variant: z.string().trim().max(140).optional() }).strict(),
]);
const requestSchema = z.object({ partId: z.string().uuid(), vehicle: vehicleSchema }).strict();

export async function POST(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  const access = await authorizeEnterpriseRoute({ request, requestId, resource: "FITMENT_EVALUATION", operation: "fitment.evaluate" });
  if (access instanceof Response) return access;
  const parsed = requestSchema.safeParse(await safeJson(request));
  if (!parsed.success) {
    await audit(request, requestId, access.principal, "DENIED", 400);
    return NextResponse.json(enterpriseError({
      requestId, code: "INVALID_REQUEST", message: "The fitment request is invalid.",
      fieldIssues: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    }), { status: 400 });
  }
  if (!canResolveSandboxVehicle(access.principal.environment, parsed.data.vehicle)) {
    await audit(request, requestId, access.principal, "DENIED", 403);
    return NextResponse.json(enterpriseError({
      requestId,
      code: "SANDBOX_FIXTURE_REQUIRED",
      message: "Test credentials are limited to the documented demonstration vehicles.",
    }), { status: 403 });
  }

  const { resolution } = await resolveVehicle({ request: parsed.data.vehicle, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
  if (!resolution.candidate) {
    const status = resolution.status === "PROVIDER_UNAVAILABLE" ? 503 : 422;
    await audit(request, requestId, access.principal, "ERROR", status);
    return NextResponse.json(enterpriseError({
      requestId, code: "VEHICLE_NOT_RESOLVED", message: "Fitment requires one resolved catalog vehicle.", retryable: resolution.status === "PROVIDER_UNAVAILABLE",
    }), { status });
  }
  if (!canAccessManufacturer(access.principal, resolution.candidate.makeSlug)) {
    await audit(request, requestId, access.principal, "DENIED", 403);
    return NextResponse.json(enterpriseError({
      requestId, code: "MANUFACTURER_RESTRICTED", message: "The credential does not permit this manufacturer.",
    }), { status: 403 });
  }

  const part = await findEnterpriseFitmentPart(parsed.data.partId, resolution.candidate.makeId, resolution.candidate.modelId);
  if (!part) {
    await audit(request, requestId, access.principal, "DENIED", 404);
    return NextResponse.json(enterpriseError({ requestId, code: "PART_NOT_FOUND", message: "The requested part was not found." }), { status: 404 });
  }
  const result = evaluatePartFitment({ vehicle: resolution.candidate, part });
  await recordEnterpriseAudit({
    requestId, principal: access.principal, method: request.method, route: new URL(request.url).pathname,
    resource: "FITMENT_EVALUATION", requiredScope: "fitment:evaluate", outcome: "ALLOWED", status: 200,
  });
  return NextResponse.json(enterpriseSuccess({
    requestId,
    data: { vehicle: resolution.candidate, fitment: result },
    evidence: [...resolution.evidence, ...result.evidence],
    unresolvedAttributes: [...new Set([...resolution.unresolvedAttributes, ...result.unresolvedAttributes])],
    usage: { operation: "fitment.evaluate", units: 1, remaining: access.remaining, resetsAt: access.resetsAt.toISOString() },
  }));
}

async function safeJson(request: Request) {
  try { return await request.json(); } catch { return null; }
}

function audit(request: Request, requestId: string, principal: import("@/modules/enterprise/domain/api-client").EnterprisePrincipal, outcome: "ALLOWED" | "DENIED" | "ERROR", status: number) {
  return recordEnterpriseAudit({
    requestId, principal, method: request.method, route: new URL(request.url).pathname,
    resource: "FITMENT_EVALUATION", requiredScope: "fitment:evaluate", outcome, status,
  });
}
