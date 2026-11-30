import "server-only";
import { prisma } from "@/lib/prisma";

export async function getIntegrationConsole(userId: string) {
  return prisma.enterpriseOrganizationMembership.findMany({
    where: { userId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    orderBy: { createdAt: "asc" },
    take: 10,
    select: {
      role: true,
      organization: {
        select: {
          id: true, name: true,
          integrationAdapters: {
            orderBy: { createdAt: "asc" }, take: 20,
            select: { id: true, name: true, environment: true, workflow: true, status: true, validatedAt: true, lastRunAt: true, lastSuccessAt: true, failureCount: true, webhookUrl: true },
          },
          batchRuns: {
            orderBy: { createdAt: "desc" }, take: 25,
            select: { id: true, environment: true, workflow: true, status: true, inputCount: true, processedCount: true, succeededCount: true, failedCount: true, createdAt: true, completedAt: true },
          },
          recoveryCases: {
            orderBy: { updatedAt: "desc" }, take: 20,
            select: { id: true, requestReference: true, status: true, updatedAt: true, outcome: { select: { outcome: true } }, draftQuote: { select: { status: true, expiresAt: true, handoffPackage: { select: { id: true } } } } },
          },
        },
      },
    },
  });
}
