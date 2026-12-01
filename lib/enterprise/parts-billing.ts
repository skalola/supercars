import "server-only";
import { prisma } from "@/lib/prisma";
import { readPartsShadowReport, exportPartsShadowCsv } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import { waivePartsShadowSettlement } from "@/modules/enterprise-billing/infrastructure/parts-shadow-waiver";

export function getPartsBillingMembership(userId: string, organizationId: string) {
  return prisma.enterpriseOrganizationMembership.findFirst({
    where: { userId, organizationId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    select: { organization: { select: { id: true, name: true } } },
  });
}

export function findPartsBillingOrganization(slug: string) {
  return prisma.enterpriseOrganization.findUnique({ where: { slug }, select: { id: true, slug: true, name: true } });
}

export function getPartsBillingReport(organizationId: string, month: string, options?: Parameters<typeof readPartsShadowReport>[3]) {
  return readPartsShadowReport(prisma, organizationId, month, options);
}

export function downloadPartsBillingCsv(organizationId: string, month: string) {
  return exportPartsShadowCsv(prisma, organizationId, month);
}

export function recordPartsBillingWaiver(input: Parameters<typeof waivePartsShadowSettlement>[1]) {
  return waivePartsShadowSettlement(prisma, input);
}
