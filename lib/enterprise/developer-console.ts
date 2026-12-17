import "server-only";
import { prisma } from "@/lib/prisma";

export async function getDeveloperConsole(userId: string) {
  return prisma.enterpriseOrganizationMembership.findMany({
    where: { userId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    orderBy: { createdAt: "asc" },
    take: 10,
    select: {
      role: true,
      organization: {
        select: {
          id: true,
          slug: true,
          name: true,
          partnerType: true, pilotProfile: true, pilotPlanId: true,
          manufacturerSlugs: true,
          credentials: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { id: true, keyId: true, name: true, environment: true, scopes: true, status: true, expiresAt: true, lastUsedAt: true },
          },
          entitlements: {
            where: { status: "ACTIVE" },
            orderBy: { operation: "asc" },
            take: 25,
            select: { operation: true, environment: true, startsAt: true, endsAt: true },
          },
          quotaPolicies: {
            where: { status: "ACTIVE" },
            orderBy: { operation: "asc" },
            take: 25,
            select: { operation: true, environment: true, windowSeconds: true, requestLimit: true },
          },
          usageBuckets: {
            orderBy: { bucketStart: "desc" },
            take: 24,
            select: { operation: true, environment: true, bucketStart: true, requestCount: true, errorCount: true },
          },
          billingSubscriptions: {
            orderBy: { createdAt: "asc" },
            take: 2,
            select: { id: true, environment: true, planCode: true, status: true, overageMode: true, currentPeriodEnd: true, cancelAtPeriodEnd: true },
          },
        },
      },
    },
  });
}
