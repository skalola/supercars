import "server-only";
import { prisma } from "@/lib/prisma";

export async function canPreviewPartnerImport(userId: string, organizationId: string) {
  const membership = await prisma.enterpriseOrganizationMembership.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { status: true, organization: { select: { status: true } } },
  });
  return membership?.status === "ACTIVE" && membership.organization.status === "ACTIVE";
}
