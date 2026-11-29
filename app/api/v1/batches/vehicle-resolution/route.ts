import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeEnterpriseRoute } from "@/lib/enterprise/commercial-route";
import { recordEnterpriseAudit } from "@/lib/enterprise/commercial-api-access";
import { beginEnterpriseBatch, checkpointEnterpriseBatch, getValidatedIntegrationAdapter, recordIntegrationWebhookOutcome } from "@/lib/enterprise/integration-center";
import { deliverIntegrationWebhook } from "@/lib/enterprise/integration-webhooks";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";
import { canExecuteIntegration, canDeliverIntegrationWebhook } from "@/modules/integration-center/domain/adapter-policy";
import { runBoundedBatch } from "@/modules/integration-center/application/run-bounded-batch";
import type { BatchCheckpoint } from "@/modules/integration-center/domain/contracts";
import { canAccessManufacturer } from "@/modules/enterprise/domain/api-client";
import { canResolveSandboxVehicle } from "@/modules/enterprise/domain/sandbox-policy";
import { enterpriseError, enterpriseRequestId, enterpriseSuccess } from "@/modules/enterprise/presentation/api-response";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";

const vehicleSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("VIN"), vin: z.string().trim().min(1).max(32) }).strict(),
  z.object({ mode: z.literal("MODEL"), make: z.string().trim().min(1).max(100), model: z.string().trim().min(1).max(140), year: z.number().int().min(1886).max(2200).optional(), variant: z.string().trim().max(140).optional() }).strict(),
]);
const requestSchema = z.object({ items: z.array(vehicleSchema).min(1).max(10) }).strict();
const workflow = "VEHICLE_RESOLUTION_BATCH" as const;

export async function POST(request: Request) {
  const requestId = enterpriseRequestId(request.headers.get("x-request-id"));
  const idempotencyKey = request.headers.get("idempotency-key")?.trim();
  const parsed = requestSchema.safeParse(await safeJson(request));
  if (!parsed.success || !idempotencyKey || idempotencyKey.length > 128) return NextResponse.json(enterpriseError({
    requestId, code: "INVALID_REQUEST", message: "A batch of 1–10 vehicles and an Idempotency-Key header are required.",
    fieldIssues: parsed.success ? [{ field: "Idempotency-Key", message: "Header must contain 1–128 characters." }] : parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
  }), { status: 400 });
  const access = await authorizeEnterpriseRoute({ request, requestId, resource: "BATCH_EXECUTION", operation: "vehicle.resolve.batch" });
  if (access instanceof Response) return access;
  const adapter = await getValidatedIntegrationAdapter(access.principal.tenantId, access.principal.environment, workflow);
  if (!canExecuteIntegration(adapter, access.principal.tenantId, access.principal.environment, workflow)) {
    await audit(request, requestId, access.principal, "DENIED", 403);
    return NextResponse.json(enterpriseError({ requestId, code: "WORKFLOW_NOT_VALIDATED", message: "This integration workflow has not been validated for the organization." }), { status: 403 });
  }

  try {
    const batch = await beginEnterpriseBatch({ organizationId: access.principal.tenantId, adapterId: adapter!.id, environment: access.principal.environment, workflow, idempotencyKey, items: parsed.data.items });
    if (batch.duplicate) return NextResponse.json(enterpriseError({ requestId, code: "BATCH_ALREADY_COMPLETED", message: "This idempotent batch has already completed." }), { status: 409 });
    const previous = parseCheckpoint(batch.run.checkpoint);
    const execution = await runBoundedBatch({
      items: parsed.data.items,
      checkpoint: previous,
      evaluate: async (item) => {
        if (!canResolveSandboxVehicle(access.principal.environment, item)) throw batchError("SANDBOX_FIXTURE_REQUIRED");
        const { resolution } = await resolveVehicle({ request: item, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
        if (!resolution.candidate) throw batchError("VEHICLE_NOT_RESOLVED");
        if (!canAccessManufacturer(access.principal, resolution.candidate.makeSlug)) throw batchError("MANUFACTURER_RESTRICTED");
        return resolution;
      },
    });
    const lastError = execution.results.findLast((result) => result.status === "FAILED")?.errorCode || null;
    await checkpointEnterpriseBatch(batch.run.id, adapter!.id, execution.checkpoint, lastError);
    let webhook: { delivered: boolean; code: string } | null = null;
    if (execution.checkpoint.complete && canDeliverIntegrationWebhook(adapter)) {
      webhook = await deliverIntegrationWebhook(adapter!, { eventId: batch.run.id, eventType: "vehicle_resolution_batch.completed", data: execution.checkpoint });
      await recordIntegrationWebhookOutcome(adapter!.id, webhook.delivered);
    }
    await audit(request, requestId, access.principal, "ALLOWED", 200);
    return NextResponse.json(enterpriseSuccess({
      requestId,
      data: { runId: batch.run.id, resumed: batch.resumed, results: execution.results, checkpoint: execution.checkpoint, webhook },
      usage: { operation: "vehicle.resolve.batch", units: 1, remaining: access.remaining, resetsAt: access.resetsAt.toISOString() },
    }));
  } catch (error) {
    const code = errorCode(error);
    const status = code === "IDEMPOTENCY_CONFLICT" ? 409 : 500;
    await audit(request, requestId, access.principal, "ERROR", status);
    return NextResponse.json(enterpriseError({ requestId, code, message: status === 409 ? "The Idempotency-Key was already used with different input." : "The bounded batch could not be completed.", retryable: status === 500 }), { status });
  }
}

function parseCheckpoint(value: unknown): BatchCheckpoint | undefined {
  if (!value || typeof value !== "object") return undefined;
  const item = value as Partial<BatchCheckpoint>;
  return Number.isInteger(item.nextIndex) && Number.isInteger(item.processedCount) && Number.isInteger(item.succeededCount) && Number.isInteger(item.failedCount) && typeof item.complete === "boolean" ? item as BatchCheckpoint : undefined;
}
function batchError(code: string) { return Object.assign(new Error(code), { code }); }
function errorCode(error: unknown) { return error && typeof error === "object" && "code" in error ? String(error.code) : "BATCH_FAILED"; }
function audit(request: Request, requestId: string, principal: Parameters<typeof recordEnterpriseAudit>[0]["principal"], outcome: "ALLOWED" | "DENIED" | "ERROR", status: number) { return recordEnterpriseAudit({ requestId, principal, method: request.method, route: new URL(request.url).pathname, resource: "BATCH_EXECUTION", requiredScope: "batch:execute", outcome, status }); }
async function safeJson(request: Request) { try { return await request.json(); } catch { return null; } }
