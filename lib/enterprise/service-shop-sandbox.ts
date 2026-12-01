import "server-only";
import { prisma } from "@/lib/prisma";
import { enterpriseCredentialCrypto } from "@/lib/enterprise/prisma-control-plane";
import { issueApiCredential } from "@/modules/enterprise/application/manage-api-credentials";
import { SERVICE_SHOP_SANDBOX as policy } from "@/modules/enterprise/domain/workspace-offers";
import { enquiryPilotSlug, startEnquiryPilot } from "./parts-enquiries";
import { ensurePilotSandboxOperation } from "./pilot-sandbox-operation";
import { RecoveryAgentRunError } from "./recovery-agent-runs";

export async function issueServiceShopSandboxKey(userId: string) {
  await startEnquiryPilot(userId);
  const slug = enquiryPilotSlug(userId);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const organization = await tx.enterpriseOrganization.findFirst({
      where: { slug, status: "ACTIVE", memberships: { some: { userId, status: "ACTIVE" } } },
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

export async function revokeServiceShopSandboxKey(userId: string) {
  const slug = enquiryPilotSlug(userId);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const result = await tx.enterpriseApiCredential.updateMany({
      where: {
        createdById: userId, name: policy.credentialName, environment: "test", status: "ACTIVE",
        organization: { slug, status: "ACTIVE", memberships: { some: { userId, status: "ACTIVE" } } },
      },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    return { revoked: result.count };
  });
}
