import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function activeWorkspaceMembership<T extends Prisma.EnterpriseOrganizationMembershipSelect>(
  userId: string, organizationId: string, select: T,
) {
  return prisma.enterpriseOrganizationMembership.findFirst({
    where: { userId, organizationId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    select,
  });
}
