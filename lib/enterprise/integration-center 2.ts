import "server-only";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { BatchCheckpoint, IntegrationAdapterState, IntegrationWorkflow } from "@/modules/integration-center/domain/contracts";

export async function getValidatedIntegrationAdapter(organizationId: string, environment: "test" | "live", workflow: IntegrationWorkflow): Promise<IntegrationAdapterState | null> {
  const row = await prisma.enterpriseIntegrationAdapter.findUnique({
    where: { organizationId_environment_workflow: { organizationId, environment, workflow } },
    select: { id: true, organizationId: true, environment: true, workflow: true, status: true, validatedAt: true, webhookUrl: true, webhookSigningKeyId: true },
  });
  if (!row || (row.environment !== "test" && row.environment !== "live") || row.workflow !== workflow || (row.status !== "DRAFT" && row.status !== "VALIDATED" && row.status !== "PAUSED")) return null;
  return { ...row, environment: row.environment, workflow, status: row.status };
}

export async function beginEnterpriseBatch(input: { organizationId: string; adapterId: string; environment: "test" | "live"; workflow: IntegrationWorkflow; idempotencyKey: string; items: unknown[] }) {
  const inputHash = crypto.createHash("sha256").update(JSON.stringify(input.items)).digest("hex");
  const key = { organizationId: input.organizationId, environment: input.environment, workflow: input.workflow, idempotencyKey: input.idempotencyKey };
  const existing = await prisma.enterpriseBatchRun.findUnique({ where: { organizationId_environment_workflow_idempotencyKey: key }, select: batchRunSelect });
  if (existing) {
    if (existing.inputHash !== inputHash) throw Object.assign(new Error("Idempotency key was reused for different batch input."), { code: "IDEMPOTENCY_CONFLICT" });
    return { run: existing, resumed: existing.status !== "COMPLETED", duplicate: existing.status === "COMPLETED" };
  }
  try {
    const run = await prisma.enterpriseBatchRun.create({
      data: { ...key, adapterId: input.adapterId, inputHash, inputCount: input.items.length },
      select: batchRunSelect,
    });
    return { run, resumed: false, duplicate: false };
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const concurrent = await prisma.enterpriseBatchRun.findUniqueOrThrow({ where: { organizationId_environment_workflow_idempotencyKey: key }, select: batchRunSelect });
    if (concurrent.inputHash !== inputHash) throw Object.assign(new Error("Idempotency key was reused for different batch input."), { code: "IDEMPOTENCY_CONFLICT" });
    return { run: concurrent, resumed: concurrent.status !== "COMPLETED", duplicate: concurrent.status === "COMPLETED" };
  }
}

export async function checkpointEnterpriseBatch(runId: string, adapterId: string, checkpoint: BatchCheckpoint, lastErrorCode: string | null) {
  const now = new Date();
  await prisma.$transaction([
    prisma.enterpriseBatchRun.update({
      where: { id: runId },
      data: {
        status: checkpoint.complete ? "COMPLETED" : "CHECKPOINTED",
        processedCount: checkpoint.processedCount,
        succeededCount: checkpoint.succeededCount,
        failedCount: checkpoint.failedCount,
        checkpoint: checkpoint as unknown as Prisma.InputJsonValue,
        lastErrorCode,
        completedAt: checkpoint.complete ? now : null,
      },
      select: { id: true },
    }),
    prisma.enterpriseIntegrationAdapter.update({
      where: { id: adapterId },
      data: {
        checkpoint: checkpoint as unknown as Prisma.InputJsonValue,
        lastRunAt: now,
        ...(checkpoint.complete && checkpoint.failedCount === 0 ? { lastSuccessAt: now } : {}),
      },
      select: { id: true },
    }),
  ]);
}

export async function recordIntegrationWebhookOutcome(adapterId: string, delivered: boolean) {
  await prisma.enterpriseIntegrationAdapter.update({
    where: { id: adapterId },
    data: delivered ? { failureCount: 0 } : { failureCount: { increment: 1 } },
    select: { id: true },
  });
}

const batchRunSelect = { id: true, adapterId: true, inputHash: true, status: true, checkpoint: true, processedCount: true, succeededCount: true, failedCount: true } as const;
