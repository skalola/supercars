import { reviewFluidStandard } from "@/modules/mechanic-intelligence/application/review-fluid-standard";
import { parallelInvestigationInput } from "@/modules/mechanic-intelligence/domain/control-investigation-strategy";
import { hasOutstandingCalculation } from "@/modules/mechanic-intelligence/domain/engineering-perception";
import { vehicleResolutionRequestSchema } from "@/modules/vehicle-resolution/domain/request-schema";
import { RecoveryAgentRunError, runShopEngineeringInquiry } from "@/lib/enterprise/recovery-agent-runs";
import { findEnterpriseFitmentPart } from "@/lib/parts/enterprise-fitment";
import { verifiedOperationParts } from "@/modules/mechanic-intelligence/infrastructure/knowledge/commercial";
import { lookupAgentKnowledge } from "@/modules/mechanic-intelligence/infrastructure/knowledge/retrieval";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeEnterpriseRoute } from "@/lib/enterprise/commercial-route";
import { engineeringReviewUsage, recordEnterpriseAudit } from "@/lib/enterprise/commercial-api-access";
import { intelligenceRepositoriesFor } from "@/lib/enterprise/intelligence-repositories";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";
import { captureReview, reviewActuatorInput } from "@/modules/mechanic-intelligence/application/review-actuator-input";
import { evaluateCommercialIntelligence } from "@/modules/intelligence-orchestration/application/evaluate-intelligence";
import { ENGINEERING_REVIEW_OPERATION, engineeringInquiry, prepareEngineeringConversation, reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import type { IntelligenceProduct } from "@/modules/intelligence-orchestration/domain/contracts";
import { canAccessManufacturer, type EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import type { EnterpriseResource } from "@/modules/enterprise/domain/access-scopes";
import { canEvaluateSandboxServiceVehicle, canResolveSandboxVehicle, sandboxServiceFixture } from "@/modules/enterprise/domain/sandbox-policy";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "@/modules/enterprise/presentation/api-response";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";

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
  product: z.enum(["SERVICE", "MECHANIC", "PARTS"]), vehicle: vehicleResolutionRequestSchema,
  mileage: z.number().int().min(0).max(10_000_000).nullable().optional(),
  serviceRecords: z.array(z.object({ mileage: z.number().int().min(0).max(10_000_000).nullable(), serviceDate: z.string().datetime().optional(), description: z.string().trim().max(500).nullable() }).strict()).max(50).optional(),
  symptoms: z.array(symptomSchema).max(20).optional(), findings: z.array(findingSchema).max(20).optional(), partId: z.string().uuid().optional(), operationId:z.string().regex(/^[a-zA-Z0-9_.-]{1,120}$/).optional(),
}).strict();

const pilotReview = z.strictObject({ product: z.literal("MECHANIC"), vehicle: vehicleResolutionRequestSchema, input: z.discriminatedUnion("mode", [captureReview, engineeringInquiry]) });
const pilotRequests = z.union([requestSchema, pilotReview]);

export async function POST(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  const enablePilot = process.env.MECHANIC_PROVIDER_EVALUATION_ENABLED === "true" && process.env.VERCEL_ENV !== "production";
  const parsed = (enablePilot ? pilotRequests : requestSchema).safeParse(await safeJson(request));
  if (!parsed.success) return NextResponse.json(enterpriseError({
    requestId, code: "INVALID_REQUEST", message: "The intelligence evaluation request is invalid.",
    fieldIssues: parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
  }), { status: 400 });

  const policy = productPolicy(parsed.data.product);
  if ("input" in parsed.data) policy.operation = parsed.data.input.mode === "ENGINEERING_INQUIRY" ? ENGINEERING_REVIEW_OPERATION : "mechanic.capture.review";
  const vehicleRequest = parsed.data.vehicle;
  const resolve = () => resolveVehicle({ request: vehicleRequest, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
  let resolved: Awaited<ReturnType<typeof resolve>> | undefined;
  const engineering = "input" in parsed.data && parsed.data.input.mode === "ENGINEERING_INQUIRY";
  const key = engineering ? request.headers.get("idempotency-key")?.trim() : undefined;
  if (typeof key === "string" && (!key.length || key.length > 128)) {
    return NextResponse.json(enterpriseError({ requestId, code: "INVALID_REQUEST", message: "Idempotency-Key must contain 1 to 128 characters." }), { status: 400 });
  }
  const access = await authorizeEnterpriseRoute({
    request, requestId, resource: policy.resource, operation: policy.operation,
    usage: key ? engineeringReviewUsage(key, parsed.data) : undefined,
    preflight: engineering ? async principal => {
      if (principal.environment !== "test") return { ok: false, status: 403, code: "TEST_KEY_REQUIRED" };
      const fixture = sandboxServiceFixture(vehicleRequest);
      if (!fixture) return { ok: false, status: 403, code: "SANDBOX_FIXTURE_REQUIRED" };
      if (!canAccessManufacturer(principal, fixture.make)) return { ok: false, status: 403, code: "MANUFACTURER_RESTRICTED" };
      resolved = await resolve();
      const candidate = resolved.resolution.candidate;
      if (!candidate || candidate.match === "PARTIAL" || candidate.makeName.toLowerCase() !== fixture.make.toLowerCase()
        || candidate.modelName.toLowerCase() !== fixture.model.toLowerCase() || (candidate.year !== null && candidate.year !== fixture.year)) return { ok: false, status: 422, code: "VEHICLE_NOT_RESOLVED" };
      if (!canAccessManufacturer(principal, candidate.makeSlug)) return { ok: false, status: 403, code: "MANUFACTURER_RESTRICTED" };
    } : undefined,
  });
  if (access instanceof Response) return access;
  if ("input" in parsed.data && access.principal.environment !== "test") {
    await audit(request, requestId, access.principal, policy, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "TEST_KEY_REQUIRED", message: "Mechanic pilot review requires a sandbox credential." }), { status: 403 });
  }
  const sandboxVehicleAllowed = (parsed.data.product === "SERVICE" || ("input" in parsed.data && parsed.data.input.mode === "ENGINEERING_INQUIRY")) && access.principal.environment === "test"
    ? canEvaluateSandboxServiceVehicle(parsed.data.vehicle)
    : canResolveSandboxVehicle(access.principal.environment, parsed.data.vehicle);
  if (!sandboxVehicleAllowed) {
    await audit(request, requestId, access.principal, policy, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "SANDBOX_FIXTURE_REQUIRED", message: "Test credentials are limited to documented demonstration vehicles." }), { status: 403 });
  }

  const { resolution } = resolved ?? await resolve();
  if (!resolution.candidate) {
    await audit(request, requestId, access.principal, policy, "ERROR", 422);
    return NextResponse.json(enterpriseError({ requestId, code: "VEHICLE_NOT_RESOLVED", message: "Evaluation requires one resolved catalog vehicle." }), { status: 422 });
  }
  if (!canAccessManufacturer(access.principal, resolution.candidate.makeSlug)) {
    await audit(request, requestId, access.principal, policy, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "MANUFACTURER_RESTRICTED", message: "The credential does not permit this manufacturer." }), { status: 403 });
  }

  if ("input" in parsed.data) {
    const { makeSlug, modelSlug, year, variant } = resolution.candidate;
    const input = parsed.data.input;
    const identity = { makeSlug, modelSlug, year: year ?? undefined, variant };
    const conversation = input.mode === "ENGINEERING_INQUIRY" ? prepareEngineeringConversation(input, identity) : undefined;
    const turns = conversation?.turns ?? [];
    const needsKnowledge = input.mode === "ENGINEERING_INQUIRY" && !conversation?.urgent && !conversation?.electricalPath;
    const standard = needsKnowledge && access.principal.environment === "test" &&
      input.mode === "ENGINEERING_INQUIRY" && !input.reference && !input.followUp
      ? await reviewFluidStandard(input.inquiry, access.principal.tenantId) : undefined;
    const passage = needsKnowledge && !standard
      ? await lookupAgentKnowledge(conversation?.pairedInquiry ?? turns.at(-1)!, {
        channel: "B2B_API", tenant: access.principal.tenantId, modelId: resolution.candidate.modelId,
        observations: turns.slice(0, -1),
      }) : null;
    const deterministic = parsed.data.input.mode === "ENGINEERING_INQUIRY"
      ? reviewEngineeringInquiry(parsed.data.input, identity, () => passage, conversation)
      : reviewActuatorInput(parsed.data.input);
    let data: unknown = standard ?? deterministic;
    if (!standard && needsKnowledge && "disposition" in deterministic.result && !input.reference &&
      (deterministic.result.disposition === "ABSTAIN" || parallelInvestigationInput(turns) || hasOutstandingCalculation([conversation?.pairedInquiry ?? turns.at(-1)!],deterministic.result.answer ?? ""))) {
      try {
        const run=await runShopEngineeringInquiry(access.principal,turns,resolution.candidate.modelId,key ?? crypto.randomUUID());
        if (run?.replayed && ["RUNNING", "CANCEL_REQUESTED"].includes(run.status)) {
          return NextResponse.json(enterpriseError({ requestId, code: "INQUIRY_IN_PROGRESS", message: "Retry this inquiry with the same Idempotency-Key.", retryable: true }),
            { status: 409, headers: { "Retry-After": "1", "Cache-Control": "private, no-store" } });
        }
        const providerRequests = run?.replayed ? 0 : run?.providerRequests ?? 0;
        const result=run?.result;
        if(result && typeof result==="object" && !Array.isArray(result) && result.decision==="REASONED" && result.guidance && typeof result.guidance==="object" && !Array.isArray(result.guidance)){
          const g=result.guidance;
          const trace = result.reasoningTrace;
          const authoritative = trace && typeof trace === "object" && !Array.isArray(trace) &&
            (trace.mode === "SAFETY_INTERVENTION" || trace.mode === "VALIDATED_PROCEDURE");
          const withheld = trace && typeof trace === "object" && !Array.isArray(trace) &&
            trace.reason === "REQUESTED_RESULT_WITHHELD" && Array.isArray(trace.calculations) && !trace.calculations.length;
          if (withheld) {
            data={mode:input.mode,providerRequests,result:{disposition:"ABSTAIN",answer:null,
              explanation:[g.title,g.detail].filter(Boolean).join(". "),nextChecks:g.nextChecks,sources:g.sources},trace};
          } else {
            data={mode:input.mode,providerRequests,result:{disposition:"ANSWERED",answer:g.title,
              explanation:!authoritative && deterministic.result.disposition === "ANSWERED" ? [g.detail, deterministic.result.answer, deterministic.result.explanation].filter(Boolean).join(" ") : g.detail,
              nextChecks:g.nextChecks,sources:g.sources},trace};
          }
        } else if(run) data={...deterministic,providerRequests};
      } catch(error) {
        if (!(error instanceof RecoveryAgentRunError)) throw error;
        const message = error.code === "REVIEW_PROCEDURE_WITHDRAWN" ? "The procedure used for this review is no longer available. Submit a new inquiry for a current assessment." : "The bounded reasoning run is unavailable.";
        return NextResponse.json(enterpriseError({requestId,code:error.code,message}),{status:error.status,headers:{"Cache-Control":"private, no-store",...(error.retryAt?{"Retry-After":String(Math.max(1,Math.ceil((error.retryAt.getTime()-Date.now())/1000)))}:{})}});
      }
    }
    await audit(request, requestId, access.principal, policy, "ALLOWED", 200);
    return NextResponse.json(enterpriseSuccess({ requestId, data,
      usage: { operation: policy.operation, units: access.units ?? 1, remaining: access.remaining, resetsAt: access.resetsAt.toISOString() },
    }), { headers: { "Cache-Control": "private, no-store" } });
  }
  const repositories = intelligenceRepositoriesFor(access.principal);
  const evaluation = await evaluateCommercialIntelligence({
    request: parsed.data,
    resolution,
    repositories,
  });
  if ("error" in evaluation) {
    const status = evaluation.error === "PART_NOT_FOUND" ? 404 : 422;
    await audit(request, requestId, access.principal, policy, "DENIED", status);
    return NextResponse.json(enterpriseError({ requestId, code: evaluation.error, message: evaluationErrorMessage(evaluation.error) }), { status });
  }
  let operationParts;
  if (process.env.MECHANIC_KNOWLEDGE_GRAPH === "1" && parsed.data.product === "PARTS" && parsed.data.operationId && parsed.data.partId
    && evaluation.fitment?.status === "VERIFIED_COMPATIBLE" && access.principal.environment === "live" && access.principal.scopes.includes("parts:read")) {
    const vehicle=resolution.candidate;
    const lookup=(id:string)=>findEnterpriseFitmentPart(id, vehicle.makeId, vehicle.modelId, true);
    const part=await lookup(parsed.data.partId);
    if(part) operationParts=await verifiedOperationParts(parsed.data.operationId,part,vehicle,access.principal.tenantId,lookup);
  }
  await audit(request, requestId, access.principal, policy, "ALLOWED", 200);
  return NextResponse.json(enterpriseSuccess({
    requestId, data: operationParts ? {...evaluation,operationParts} : evaluation, evidence: evaluation.evidence, warnings: evaluation.warnings,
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
