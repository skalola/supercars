"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { serverTestIdPattern, workspaceConnectionRoutes, type QuickstartWorkflow } from "@/modules/enterprise/domain/workspace-connection";

export async function verifyServerConnection(organizationId: string, workflow: QuickstartWorkflow, requestId: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || typeof organizationId !== "string" || organizationId.length > 128
    || typeof requestId !== "string" || !serverTestIdPattern.test(requestId)
    || typeof workflow !== "string" || !Object.hasOwn(workspaceConnectionRoutes, workflow)) return null;

  const { path, scope } = workspaceConnectionRoutes[workflow];
  const now = new Date();
  const receipt = await prisma.enterpriseAuditEvent.findFirst({
    where: {
      requestId, organizationId, route: path, method: "POST", requiredScope: scope,
      outcome: "ALLOWED", status: { in: [200, 201] },
      organization: { status: "ACTIVE", memberships: { some: { userId, status: "ACTIVE" } } },
      credential: {
        organizationId, environment: "test", status: "ACTIVE", scopes: { has: scope },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    },
    orderBy: { occurredAt: "desc" },
    select: { status: true, occurredAt: true },
  });
  return receipt ? { status: receipt.status, occurredAt: receipt.occurredAt.toISOString() } : null;
}
