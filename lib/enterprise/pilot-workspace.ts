import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { PartnerExperienceSlug } from "@/modules/enterprise/domain/partner-experiences";
import { findSetupProfile, workspaceSetupProfiles } from "@/modules/enterprise/domain/workspace-setup";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { RecoveryAgentRunError } from "./recovery-agent-runs";

export type PilotSelection = { profile: PartnerExperienceSlug; planId: string };

export async function provisionPilotWorkspace(
  actorUserId: string,
  selection: PilotSelection | undefined,
  slugFor: (userId: string, profile: PartnerExperienceSlug) => string,
  sampleDataset: () => Prisma.EnterpriseEnquiryDatasetRevisionCreateWithoutOrganizationInput,
) {
  const profile = selection === undefined ? "parts-retailers" : findSetupProfile(selection?.profile);
  const plan = findAgentPilotPlan(selection?.planId);
  if (!profile || (selection !== undefined && !plan)) throw new RecoveryAgentRunError("INVALID_PILOT_SELECTION", 400);
  const { label, partnerType } = workspaceSetupProfiles[profile];
  const slug = slugFor(actorUserId, profile);
  const preferences = plan ? { pilotProfile: profile, pilotPlanId: plan.id } : undefined;

  // Serialize concurrent signups for this user and client type. Revisiting
  // the legacy sample must never clear the saved plan or grant paid access.
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const existing = await tx.enterpriseOrganization.findUnique({
      where: { slug },
      select: { id: true, pilotProfile: true, pilotPlanId: true, partnerType: true, status: true,
        memberships: { where: { userId: actorUserId, status: "ACTIVE" }, select: { id: true } } },
    });
    if (existing) {
      if (existing.status !== "ACTIVE" || !existing.memberships.length || existing.partnerType !== partnerType ||
          (existing.pilotProfile !== null && existing.pilotProfile !== profile)) {
        throw new RecoveryAgentRunError("ORGANIZATION_ACCESS_DENIED", 403);
      }
      if (!preferences || (existing.pilotProfile === profile && existing.pilotPlanId === preferences.pilotPlanId)) {
        return { id: existing.id };
      }
      return tx.enterpriseOrganization.update({
        where: { id: existing.id, status: "ACTIVE", partnerType, memberships: { some: { userId: actorUserId, status: "ACTIVE" } } },
        data: preferences, select: { id: true },
      });
    }
    return tx.enterpriseOrganization.create({
      data: {
        slug, name: profile === "parts-retailers" ? "Parts pilot workspace" : `${label} pilot workspace`,
        partnerType, ...preferences,
        memberships: { create: { userId: actorUserId, role: "DEVELOPER" } },
        ...(profile === "parts-retailers" && { enquiryDatasetRevisions: { create: sampleDataset() } }),
      },
      select: { id: true },
    });
  });
}
