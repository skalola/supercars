import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeEnterpriseRoute } from "@/lib/enterprise/commercial-route";
import { recordEnterpriseAudit } from "@/lib/enterprise/commercial-api-access";
import { getPrismaIntelligenceRepositories } from "@/lib/enterprise/intelligence-repositories";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";
import { captureReview, reviewActuatorInput } from "@/modules/mechanic-intelligence/application/review-actuator-input";
import { evaluateCommercialIntelligence } from "@/modules/intelligence-orchestration/application/evaluate-intelligence";
import { sandboxIntelligenceRepositories } from "@/modules/intelligence-orchestration/infrastructure/sandbox-repositories";
import type { IntelligenceProduct } from "@/modules/intelligence-orchestration/domain/contracts";
import { canAccessManufacturer, type EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import type { EnterpriseResource } from "@/modules/enterprise/domain/access-scopes";
import { canEvaluateSandboxServiceVehicle, canResolveSandboxVehicle } from "@/modules/enterprise/domain/sandbox-policy";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "@/modules/enterprise/presentation/api-response";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";

const vehicleSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("VIN"), vin: z.string().trim().min(1).max(32) }).strict(),
  z.object({ mode: z.literal("MODEL"), make: z.string().trim().min(1).max(100), model: z.string().trim().min(1).max(140), year: z.number().int().min(1886).max(2200).optional(), variant: z.string().trim().max(140).optional() }).strict(),
]);
const symptomSchema = z.object({
  code: z.string().trim().min(1).max(80), description: z.string().trim().min(1).max(500),
  reportedBy: z.enum(["OWNER", "TECHNICIAN", "IMPORTED"]), observedAt: z.coerce.date().nullable(), mileage: z.number().int().min(0).max(10_000_000).nullable(),
}).strict();
const findingSchema = z.object({
  id: z.string().trim().min(1).max(128), componentId: z.string().trim().max(128).nullable(),
  status: z.enum(["OBSERVED", "CONFIRMED", "INCONCLUSIVE"]), description: z.string().trim().min(1).max(500),
  providerName: z.string().trim().min(1).max(160), observedAt: z.coerce.date(), evidenceIds: z.array(z.string().trim().min(1).max(128)).max(20),
}).strict();
const requestSchema = z.object({
  product: z.enum(["SERVICE", "MECHANIC", "PARTS"]), vehicle: vehicleSchema,
  mileage: z.number().int().min(0).max(10_000_000).nullable().optional(),
  serviceRecords: z.array(z.object({ mileage: z.number().int().min(0).max(10_000_000).nullable(), serviceDate: z.string().datetime().optional(), description: z.string().trim().max(500).nullable() }).strict()).max(50).optional(),
  symptoms: z.array(symptomSchema).max(20).optional(), findings: z.array(findingSchema).max(20).optional(), partId: z.string().uuid().optional(),
}).strict();

const pilotCapture = z.strictObject({ product: z.literal("MECHANIC"), vehicle: vehicleSchema, input: captureReview });
const pilotRequests = z.union([requestSchema, pilotCapture]);

export async function POST(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  const enableCapture = process.env.MECHANIC_PROVIDER_EVALUATION_ENABLED === "true" && process.env.VERCEL_ENV !== "production";
  const parsed = (enableCapture ? pilotRequests : requestSchema).safeParse(await safeJson(request));
  if (!parsed.success) return NextResponse.json(enterpriseError({
    requestId, code: "INVALID_REQUEST", message: "The intelligence evaluation request is invalid.",
    fieldIssues: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
  }), { status: 400 });

  const policy = productPolicy(parsed.data.product);
  if ("input" in parsed.data) policy.operation = "mechanic.capture.review";
  const access = await authorizeEnterpriseRoute({ request, requestId, resource: policy.resource, operation: policy.operation });
  if (access instanceof Response) return access;
  if ("input" in parsed.data && access.principal.environment !== "test") {
    await audit(request, requestId, access.principal, policy, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "TEST_KEY_REQUIRED", message: "Capture review requires a sandbox credential." }), { status: 403 });
  }
  const sandboxVehicleAllowed = parsed.data.product === "SERVICE" && access.principal.environment === "test"
    ? canEvaluateSandboxServiceVehicle(parsed.data.vehicle)
    : canResolveSandboxVehicle(access.principal.environment, parsed.data.vehicle);
  if (!sandboxVehicleAllowed) {
    await audit(request, requestId, access.principal, policy, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "SANDBOX_FIXTURE_REQUIRED", message: "Test credentials are limited to documented demonstration vehicles." }), { status: 403 });
  }

  const { resolution } = await resolveVehicle({ request: parsed.data.vehicle, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
  if (!resolution.candidate) {
    await audit(request, requestId, access.principal, policy, "ERROR", 422);
    return NextResponse.json(enterpriseError({ requestId, code: "VEHICLE_NOT_RESOLVED", message: "Evaluation requires one resolved catalog vehicle." }), { status: 422 });
  }
  if (!canAccessManufacturer(access.principal, resolution.candidate.makeSlug)) {
    await audit(request, requestId, access.principal, policy, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "MANUFACTURER_RESTRICTED", message: "The credential does not permit this manufacturer." }), { status: 403 });
  }

  if ("input" in parsed.data) {
    const data = reviewActuatorInput(parsed.data.input);
    await audit(request, requestId, access.principal, policy, "ALLOWED", 200);
    return NextResponse.json(enterpriseSuccess({ requestId, data,
      usage: { operation: policy.operation, units: 1, remaining: access.remaining, resetsAt: access.resetsAt.toISOString() },
    }), { headers: { "Cache-Control": "private, no-store" } });
  }
  const evaluation = await evaluateCommercialIntelligence({
    request: parsed.data,
    resolution,
    repositories: access.principal.environment === "test" ? sandboxIntelligenceRepositories : getPrismaIntelligenceRepositories(access.principal.tenantId),
  });
  if ("error" in evaluation) {
    const status = evaluation.error === "PART_NOT_FOUND" ? 404 : 422;
    await audit(request, requestId, access.principal, policy, "DENIED", status);
    return NextResponse.json(enterpriseError({ requestId, code: evaluation.error, message: evaluationErrorMessage(evaluation.error) }), { status });
  }
  await audit(request, requestId, access.principal, policy, "ALLOWED", 200);
  return NextResponse.json(enterpriseSuccess({
    requestId, data: evaluation, evidence: evaluation.evidence, warnings: evaluation.warnings,
    unresolvedAttributes: evaluation.unresolvedAttributes,
    usage: { operation: policy.operation, units: 1, remaining: access.remaining, resetsAt: access.resetsAt.toISOString() },
  }));
}

function productPolicy(product: IntelligenceProduct): { resource: EnterpriseResource; operation: string; requiredScope: string } {
  if (product === "SERVICE") return { resource: "MAINTENANCE_INTELLIGENCE", operation: "maintenance.evaluate", requiredScope: "maintenance:read" };
  if (product === "MECHANIC") return { resource: "MECHANIC_INTELLIGENCE", operation: "mechanic.evaluate", requiredScope: "mechanic:read" };
  return { resource: "FITMENT_EVALUATION", operation: "fitment.evaluate", requiredScope: "fitment:evaluate" };
}

function audit(request: Request, requestId: string, principal: EnterprisePrincipal, policy: ReturnType<typeof productPolicy>, outcome: "ALLOWED" | "DENIED" | "ERROR", status: number) {
  return recordEnterpriseAudit({ requestId, principal, method: request.method, route: new URL(request.url).pathname, resource: policy.resource, requiredScope: policy.requiredScope, outcome, status });
}

function evaluationErrorMessage(code: string) {
  if (code === "PART_ID_REQUIRED") return "Parts evaluation requires a partId.";
  if (code === "PART_NOT_FOUND") return "The requested part was not found.";
  return "The vehicle could not be resolved.";
}

async function safeJson(request: Request) {
  try { return await request.json(); } catch { return null; }
}
