import "server-only";
import { prisma } from "@/lib/prisma";
import { getApplicableMaintenanceRules } from "@/lib/maintenance/applicability";
import { findEnterpriseFitmentPart } from "@/lib/parts/enterprise-fitment";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { readReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-read";
import type { IntelligenceRepositories } from "@/modules/intelligence-orchestration/domain/contracts";

const sharedRepositories: Omit<IntelligenceRepositories, "mechanicRecommendations"> = {
  async maintenanceRules(vehicle) {
    const rows = await getApplicableMaintenanceRules(prisma, {
      makeId: vehicle.makeId,
      modelId: vehicle.modelId,
      year: vehicle.year,
    }, {
      id: true, serviceName: true, description: true, intervalMiles: true, intervalMonths: true,
      priority: true, sourceType: true, sourceName: true, sourceUrl: true, confidence: true,
      reviewStatus: true, updatedAt: true,
      parts: { select: { componentTypeId: true } },
    }, 12);
    return rows.map((row) => ({
      id: row.id,
      serviceName: row.serviceName,
      description: row.description,
      intervalMiles: row.intervalMiles,
      intervalMonths: row.intervalMonths,
      priority: row.priority,
      relatedPartTypeIds: row.parts.flatMap((item) => item.componentTypeId ? [item.componentTypeId] : []),
      evidence: {
        id: `maintenance:${row.id}`,
        sourceType: maintenanceSourceType(row.sourceType),
        sourceName: row.sourceName,
        sourceUrl: row.sourceUrl,
        usageRights: "UNKNOWN" as const,
        verificationStatus: verificationStatus(row.reviewStatus, row.confidence),
        capturedAt: row.updatedAt,
      },
    }));
  },
  fitmentPart(partId, vehicle) {
    return findEnterpriseFitmentPart(partId, vehicle.makeId, vehicle.modelId);
  },
};

export function getPrismaIntelligenceRepositories(organizationId: string): IntelligenceRepositories {
  return {
    ...sharedRepositories,
    mechanicRecommendations(vehicle, symptoms) {
      return readReviewedMechanicKnowledge(prisma, {
        vehicle, symptoms, organizationId, profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, use: "B2B_API",
      });
    },
  };
}

function maintenanceSourceType(value: string) {
  if (/OEM|MANUFACTURER/i.test(value)) return "OEM" as const;
  if (/NHTSA|REGULATORY/i.test(value)) return "REGULATORY" as const;
  return "TRUSTED_REFERENCE" as const;
}

function verificationStatus(reviewStatus: string, confidence: string) {
  if (reviewStatus === "APPROVED" && /SOURCE_VERIFIED|HIGH/i.test(confidence)) return "VERIFIED" as const;
  if (reviewStatus === "APPROVED" || reviewStatus === "REVIEWED") return "REVIEWED" as const;
  return "NEEDS_REVIEW" as const;
}
