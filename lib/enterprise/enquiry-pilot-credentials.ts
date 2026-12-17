import "server-only";
import { prisma } from "@/lib/prisma";
import { enterpriseCredentialCrypto } from "@/lib/enterprise/prisma-control-plane";
import { issueApiCredential } from "@/modules/enterprise/application/manage-api-credentials";
import { enquiryPilotSlug, PARTS_ENQUIRY_OPERATION, prepareAutomotiveDemoRevision } from "./parts-enquiries";
import { ensurePilotSandboxOperation } from "./pilot-sandbox-operation";
import { RecoveryAgentRunError } from "./recovery-agent-runs";

const scope = "parts:enquiry:execute";
const credentialName = "Parts pilot test key";

export async function issueEnquiryPilotKey(userId: string, demo: "civic" | "ferrari" = "civic", id?: string) {
  return prisma.$transaction(async (tx) => {
    const slug = enquiryPilotSlug(userId);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const organization = await tx.enterpriseOrganization.findFirst({
      where: { id, slug, status: "ACTIVE", partnerType: "PARTS_RESELLER", OR: [{ pilotProfile: null }, { pilotProfile: "parts-retailers" }], memberships: { some: { userId, status: "ACTIVE" } }, enquiryDatasetRevisions: { some: { classification: "SAMPLE" } } },
      select: { id: true, enquiryDatasetRevisions: { where: { classification: "SAMPLE", sourceReference: "SupercarDash synthetic walkthrough" }, orderBy: { importedAt: "desc" }, take: 1, select: { id: true } } },
    });
    if (!organization) throw new RecoveryAgentRunError("PILOT_WORKSPACE_REQUIRED", 403);
    const now = new Date();
    const active = await tx.enterpriseApiCredential.findFirst({
      where: { organizationId: organization.id, createdById: userId, name: credentialName, environment: "test", status: "ACTIVE", expiresAt: { gt: now } },
      select: { id: true },
    });
    if (active) throw new RecoveryAgentRunError("PILOT_KEY_ALREADY_ACTIVE", 409);
    await ensurePilotSandboxOperation(tx, {
      organizationId: organization.id, operation: PARTS_ENQUIRY_OPERATION, now, requestLimit: 5, windowSeconds: 3600,
    });
    const revision = demo === "ferrari" ? await prepareAutomotiveDemoRevision(tx, organization.id) : organization.enquiryDatasetRevisions[0];
    if (!revision) throw new RecoveryAgentRunError("DATASET_NOT_FOUND", 404);
    const issued = await issueApiCredential({
      input: { organizationId: organization.id, createdById: userId, name: credentialName, environment: "test", scopes: [scope], manufacturerSlugs: [demo === "ferrari" ? "ferrari" : "honda"], expiresAt: new Date(now.getTime() + 7 * 86400_000) },
      repository: {
        create: (input) => tx.enterpriseApiCredential.create({ data: input, select: { id: true } }),
        rotate: async () => { throw new Error("Pilot keys must be revoked before issuing another."); },
      },
      ...enterpriseCredentialCrypto,
    });
    return { ...issued, datasetRevisionId: revision.id };
  });
}

export async function revokeEnquiryPilotKey(userId: string, id?: string) {
  const result = await prisma.enterpriseApiCredential.updateMany({
    where: {
      createdById: userId, name: credentialName, environment: "test", status: "ACTIVE",
      organization: { id, slug: enquiryPilotSlug(userId), status: "ACTIVE", memberships: { some: { userId, status: "ACTIVE" } } },
    },
    data: { status: "REVOKED", revokedAt: new Date() },
  });
  return { revoked: result.count };
}
