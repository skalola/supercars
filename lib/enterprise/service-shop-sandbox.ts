import "server-only";
import { findSetupProfile, workspaceSetupProfiles } from "@/modules/enterprise/domain/workspace-setup";
import { prisma } from "@/lib/prisma";
import { enterpriseCredentialCrypto } from "@/lib/enterprise/prisma-control-plane";
import { issueApiCredential } from "@/modules/enterprise/application/manage-api-credentials";
import { WORKSPACE_QUICKSTART_KEYS } from "@/modules/enterprise/domain/workspace-offers";
import { enquiryPilotSlug, startEnquiryPilot } from "./parts-enquiries";
import { ensurePilotSandboxOperation } from "./pilot-sandbox-operation";
import { RecoveryAgentRunError } from "./recovery-agent-runs";

type QuickstartWorkflow = keyof typeof WORKSPACE_QUICKSTART_KEYS;

// The requested workspace is a selector, never authorization. Bind it to
// the current user's pilot slug, persisted workflow and active membership.
async function pilotWhere(userId: string, workflow: QuickstartWorkflow, id?: string, revoke = false) {
  const active = { status: "ACTIVE", memberships: { some: { userId, status: "ACTIVE" } } };
  const fallback = enquiryPilotSlug(userId, "service-platforms");
  const workspace = await prisma.enterpriseOrganization.findFirst({
    where: { ...active, ...(id ? { id } : { slug: workflow === "service" ? fallback : enquiryPilotSlug(userId) }) },
    select: { id: true, pilotProfile: true, slug: true },
  });
  const profile = findSetupProfile(workspace?.pilotProfile);
  if (workspace && profile && workspaceSetupProfiles[profile].key === workflow &&
      workspace.slug === enquiryPilotSlug(userId, profile)) {
    return { ...active, ...workspace, partnerType: workspaceSetupProfiles[profile].partnerType };
  }
  // Older service keys share the original retailer workspace. A profile upgrade
  // must not strand them, but only a dedicated service pilot can issue new keys after pinning.
  if (workflow === "service" && workspace?.slug === enquiryPilotSlug(userId) &&
      (workspace.pilotProfile === null || (revoke && workspace.pilotProfile === "parts-retailers"))) {
    return { ...active, ...workspace, partnerType: "PARTS_RESELLER" };
  }
  if (!id && workflow === "service" && !workspace) {
    const legacy = await prisma.enterpriseOrganization.findFirst({
      where: { ...active, slug: enquiryPilotSlug(userId), pilotProfile: null, partnerType: "PARTS_RESELLER" }, select: { id:true },
    });
    if (legacy) return { ...active, ...legacy, slug: enquiryPilotSlug(userId), pilotProfile: null };
  }
  throw new RecoveryAgentRunError("PILOT_WORKSPACE_REQUIRED", 403);
}

export async function issueServiceShopSandboxKey(userId: string, id?: string) {
  if (!id) {
    const existing = await prisma.enterpriseOrganization.findFirst({
      where: { OR: [{slug:enquiryPilotSlug(userId, "service-platforms")}, {slug:enquiryPilotSlug(userId),pilotProfile:null}] },
      select: { id:true },
    });
    if (!existing) await startEnquiryPilot(userId, {profile:"service-platforms",planId:"good"});
  }
  return issueWorkspaceQuickstartKey(userId, "service", id);
}

export async function issueWorkspaceQuickstartKey(userId: string, workflow: QuickstartWorkflow, id?: string) {
  const policy = WORKSPACE_QUICKSTART_KEYS[workflow];
  const where = await pilotWhere(userId, workflow, id);
  const { slug } = where;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const organization = await tx.enterpriseOrganization.findFirst({
      where,
      select: { id: true },
    });
    if (!organization) throw new RecoveryAgentRunError("PILOT_WORKSPACE_REQUIRED", 403);
    const now = new Date();
    const credentialIdentity = {
      organizationId: organization.id, name: policy.credentialName, environment: "test" as const, createdById: userId,
    };
    const active = await tx.enterpriseApiCredential.findFirst({
      where: { ...credentialIdentity, status: "ACTIVE", expiresAt: { gt: now } }, select: { id: true },
    });
    if (active) throw new RecoveryAgentRunError("PILOT_KEY_ALREADY_ACTIVE", 409);

    await ensurePilotSandboxOperation(tx, {
      organizationId: organization.id, operation: policy.operation, now,
      requestLimit: policy.requestLimit, windowSeconds: policy.windowSeconds,
    });
    return issueApiCredential({
      input: {
        ...credentialIdentity, scopes: [policy.scope], manufacturerSlugs: [...policy.manufacturers],
        expiresAt: new Date(now.getTime() + policy.expiresInDays * 86_400_000),
      },
      repository: {
        create: (data) => tx.enterpriseApiCredential.create({ data, select: { id: true } }),
        rotate: async () => { throw new Error("Revoke the existing sandbox key first."); },
      },
      ...enterpriseCredentialCrypto,
    });
  });
}

export function revokeServiceShopSandboxKey(userId: string, id?: string) {
  return revokeWorkspaceQuickstartKey(userId, "service", id);
}

export async function revokeWorkspaceQuickstartKey(userId: string, workflow: QuickstartWorkflow, id?: string) {
  const policy = WORKSPACE_QUICKSTART_KEYS[workflow];
  const organization = await pilotWhere(userId, workflow, id, true);
  const { slug } = organization;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const result = await tx.enterpriseApiCredential.updateMany({
      where: {
        createdById: userId, name: policy.credentialName, environment: "test", status: "ACTIVE",
        organization,
      },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    return { revoked: result.count };
  });
}
