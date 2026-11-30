import "server-only";
import { prisma } from "@/lib/prisma";

export async function canPreviewPartnerImport(userId: string, organizationId: string) {
  return Boolean(await getPartnerImportMembership(userId, organizationId));
}

export async function getPartnerImportMembership(userId: string, organizationId: string) {
  const membership = await prisma.enterpriseOrganizationMembership.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
    select: { status: true, role: true, organization: { select: { status: true } } },
  });
  return membership?.status === "ACTIVE" && membership.organization.status === "ACTIVE" ? { role: membership.role } : null;
}
