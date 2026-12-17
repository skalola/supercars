import "server-only";

import { enquiryPilotSlug } from "@/lib/enterprise/parts-enquiries";
import { workspaceSetupProfiles, findSetupProfile } from "@/modules/enterprise/domain/workspace-setup";
import { WORKSPACE_QUICKSTART_KEYS } from "@/modules/enterprise/domain/workspace-offers";
import { prisma } from "@/lib/prisma";
import { serverTestIdPattern, workspaceConnectionRoutes, type QuickstartWorkflow } from "@/modules/enterprise/domain/workspace-connection";

export async function verifyPilotConnection(userId: string, organizationId: string, workflow: QuickstartWorkflow, requestId: string, keyId: string) {
  if (!userId || typeof organizationId !== "string" || !organizationId || organizationId.length > 128
    || typeof keyId !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(keyId)
    || typeof requestId !== "string" || !serverTestIdPattern.test(requestId)
    || typeof workflow !== "string" || !Object.hasOwn(workspaceConnectionRoutes, workflow)) return null;

  const { path, scope } = workspaceConnectionRoutes[workflow];
  const name = workflow === "parts" ? "Parts pilot test key" : WORKSPACE_QUICKSTART_KEYS[workflow].credentialName;
  const now = new Date();
  // Only attest a recent successful API request. The caller controls the request
  // ID, so this cannot establish where a request originated or prove installation.
  const earliest = new Date(now.getTime() - 15 * 60_000);
  const receipt = await prisma.enterpriseAuditEvent.findFirst({
    where: {
      requestId, organizationId, route: path, method: "POST", requiredScope: scope,
      outcome: "ALLOWED", occurredAt: { gte: earliest, lte: now }, status: { in: [200, 201] },
      organization: { status: "ACTIVE", memberships: { some: { userId, status: "ACTIVE" } } },
      credential: {
        organizationId, keyId, name, createdById: userId, environment: "test", status: "ACTIVE",
        scopes: { equals: [scope] }, expiresAt: { gt: now }, revokedAt: null,
      },
    },
    orderBy: { occurredAt: "desc" },
    select: { status: true, occurredAt: true, organization: {
      select: { slug: true, pilotProfile: true, partnerType: true },
    } },
  });
  if (!receipt?.organization) return null;
  const { slug, pilotProfile, partnerType } = receipt.organization;
  const profile = pilotProfile === null ? "parts-retailers" : findSetupProfile(pilotProfile);
  if (!profile || slug !== enquiryPilotSlug(userId, profile) || workspaceSetupProfiles[profile].key !== workflow
    || workspaceSetupProfiles[profile].partnerType !== partnerType) return null;
  return { status: receipt.status, occurredAt: receipt.occurredAt.toISOString() };
}
