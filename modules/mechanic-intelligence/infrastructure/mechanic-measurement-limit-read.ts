import type { PrismaClient } from "@prisma/client";
import { mechanicReviewedMetadata } from "../domain/knowledge-bundle";
import type { ReviewedMeasurementLimitScope, ReviewedMeasurementLimitSet, UnresolvedDiagnosticFinding } from "../domain/reviewed-measurement-limits";

const lookupLimit = 50;
type LimitRow = ReviewedMeasurementLimitSet["limits"][number] & {
  reviewedAt: Date;
  validUntil: Date;
  source: Omit<ReviewedMeasurementLimitSet["source"], "sourceType" | "approvedUses"> & { sourceType: string };
};

export async function readReviewedMeasurementLimits(
  db: PrismaClient,
  familyId: string,
  findings: readonly UnresolvedDiagnosticFinding[],
  scope: ReviewedMeasurementLimitScope,
): Promise<ReviewedMeasurementLimitSet[]> {
  const { makeSlug, vehicle, organizationId, profile, use, now } = scope;
  if (!makeSlug || !vehicle?.variantId || !vehicle.region || vehicle.year === null || !Number.isInteger(vehicle.year)
    || (profile.makeSlug && profile.makeSlug !== makeSlug)) return [];

  const requests = new Map<string, { protocolId: string; readingId: string; unit: string }>();
  for (const { measurement } of findings) {
    if (!measurement) continue;
    for (const { id, unit } of measurement.readings) {
      requests.set(JSON.stringify([measurement.protocolId, id, unit]), { protocolId: measurement.protocolId, readingId: id, unit });
      if (requests.size > lookupLimit) return [];
    }
  }
  if (!requests.size) return [];

  const rows = await db.$queryRaw<LimitRow[]>`
    SELECT l."familyId", l."protocolId", l."readingId", l."unit", l."value", l."makeSlug", l."modelId",
      l."variantId", l."year", l."marketCode", l."equipmentCodes", l."evidenceLocator", l."reviewedAt", l."validUntil",
      jsonb_build_object('code', s."code", 'revision', s."revision", 'name', s."name",
        'sourceType', s."sourceType", 'url', s."url", 'organizationId', s."organizationId") AS source
    FROM "MechanicMeasurementLimit" l
    JOIN "MechanicKnowledgeSource" s ON s."id" = l."sourceId"
    JOIN jsonb_to_recordset(${JSON.stringify([...requests.values()])}::jsonb)
      AS q("protocolId" text, "readingId" text, unit text)
      ON q."protocolId" = l."protocolId" AND q."readingId" = l."readingId" AND q.unit = l."unit"
    WHERE l."familyId" = ${familyId} AND l."makeSlug" = ${makeSlug}
      AND l."modelId" = ${vehicle.modelId} AND l."variantId" = ${vehicle.variantId}
      AND l."year" = ${vehicle.year} AND l."marketCode" = ${vehicle.region}
      AND l."reviewedAt" <= ${now} AND l."validUntil" > ${now}
      AND s."active" AND ${use} = ANY(s."approvedUses")
      AND (s."organizationId" IS NULL OR s."organizationId" = ${organizationId})
    LIMIT ${lookupLimit + 1}
  `;
  if (rows.length > lookupLimit) return [];

  return rows.flatMap(({ source, reviewedAt, validUntil, ...limit }) => {
    const sourceType = mechanicReviewedMetadata.source.shape.sourceType.safeParse(source.sourceType);
    if (!sourceType.success) return [];
    return [{
      source: { ...source, sourceType: sourceType.data, approvedUses: [use] },
      review: { reviewedAt: reviewedAt.toISOString(), validUntil: validUntil.toISOString() },
      limits: [limit],
    }];
  });
}
