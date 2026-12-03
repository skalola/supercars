import { z } from "zod";
import { getMechanic100Family } from "./mechanic-100";
import { mechanicReviewedMetadata } from "./knowledge-bundle";
import type { DiagnosticFinding, DiagnosticMeasurementSet } from "./rank-diagnostic-hypotheses";
import { isMechanicSourceAllowed } from "./source-access";

const identifier = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/);
const reference = z.string().trim().min(1).max(160);

const limitSchema = z.strictObject({
  familyId: identifier, protocolId: identifier, readingId: identifier,
  unit: reference, value: z.number().nonnegative(),
  makeSlug: identifier, modelId: reference, variantId: reference,
  year: z.number().int().min(1886).max(2200), marketCode: z.string().regex(/^[A-Z]{2}$/),
  equipmentCodes: z.array(reference).max(12),
  evidenceLocator: reference,
});

export function measurementRequirementsForFamily(familyId: string) {
  const entry = getMechanic100Family(familyId);
  if (entry?.status !== "SOURCE_BACKED") return [];
  const observations = entry.family.hypotheses.flatMap(({ supports, contradicts }) => [...supports, ...contradicts]);
  return [...observations, ...(entry.family.contextObservations ?? [])]
    .flatMap(({ id, measurementRequirement }) => measurementRequirement ? [{ id, ...measurementRequirement }] : []);
}

const limitsSchema = z.array(limitSchema).min(1).max(50).superRefine((limits, ctx) => {
  const keys = new Set<string>();
  for (const [index, limit] of limits.entries()) {
    const { familyId, protocolId, readingId, unit, makeSlug, modelId, variantId, year, marketCode, equipmentCodes } = limit;
    const knownReading = measurementRequirementsForFamily(familyId).some(({ readings, prerequisiteMinimums }) =>
      [...readings, ...(prerequisiteMinimums ?? [])].some((reading) => reading.id === readingId && reading.unit === unit
        && limit.value <= (reading.maximumPossibleValue ?? Infinity)));
    const equipment = [...new Set(equipmentCodes)].sort();
    const key = JSON.stringify([familyId, protocolId, readingId, makeSlug, modelId, variantId, year, marketCode, equipment]);
    if (!knownReading || equipment.length !== equipmentCodes.length || keys.has(key)) {
      ctx.addIssue({ code: "custom", path: [index], message: "Use a known reading and unit with a unique test and vehicle scope." });
    }
    keys.add(key);
  }
});

export const measurementLimitDraftSchema = z.strictObject({
  source: mechanicReviewedMetadata.source,
  author: mechanicReviewedMetadata.review.shape.author,
  limits: limitsSchema,
});

export const reviewedMeasurementLimitBundleSchema = z.strictObject({
  ...mechanicReviewedMetadata,
  limits: limitsSchema,
}).superRefine(({ review }, ctx) => {
  if (review.author.toLowerCase() === review.reviewer.toLowerCase() || Date.parse(review.reviewedAt) >= Date.parse(review.validUntil)) {
    ctx.addIssue({ code: "custom", path: ["review"], message: "Use a separate reviewer and an expiry after review." });
  }
});

export type ReviewedMeasurementLimitBundle = z.infer<typeof reviewedMeasurementLimitBundleSchema>;
export type ReviewedMeasurementLimitSet = {
  source: Omit<ReviewedMeasurementLimitBundle["source"], "license" | "rightsReference">;
  review: Pick<ReviewedMeasurementLimitBundle["review"], "reviewedAt" | "validUntil">;
  limits: readonly ReviewedMeasurementLimitBundle["limits"][number][];
};
export type UnresolvedDiagnosticFinding = Omit<DiagnosticFinding, "measurement"> & {
  measurement?: {
    protocolId: string;
    conditions: readonly string[];
    readings: readonly Pick<DiagnosticMeasurementSet["readings"][number], "id" | "unit" | "value">[];
  };
};

export type ReviewedMeasurementLimitScope = Omit<Parameters<typeof isMechanicSourceAllowed>[1], "use"> & {
  use: Exclude<Parameters<typeof isMechanicSourceAllowed>[1]["use"], "TRAINING">;
  confirmedEquipmentCodes: readonly string[];
};

export function attachReviewedMeasurementLimits(
  familyId: string,
  findings: readonly UnresolvedDiagnosticFinding[],
  bundles: readonly ReviewedMeasurementLimitSet[],
  scope: ReviewedMeasurementLimitScope,
): DiagnosticFinding[] {
  const available = new Map<string, Map<number, string>>();
  for (const { source, review, limits } of bundles) {
    const reviewedAt = new Date(review.reviewedAt);
    if (!(reviewedAt <= scope.now)) continue;
    for (const limit of limits) {
      if (limit.familyId !== familyId || limit.equipmentCodes.some((code) => !scope.confirmedEquipmentCodes.includes(code))) continue;
      const reference = `${source.code}@${source.revision}#${limit.evidenceLocator}`;
      if (!isMechanicSourceAllowed({
        evidence: {
          id: reference, sourceType: source.sourceType, sourceName: source.name, sourceUrl: source.url,
          usageRights: "PERMITTED", verificationStatus: "REVIEWED", capturedAt: reviewedAt,
        },
        approvedUses: source.approvedUses,
        access: source.organizationId ? { kind: "ORGANIZATION", organizationId: source.organizationId } : { kind: "PUBLIC" },
        makeSlugs: [limit.makeSlug], modelIds: [limit.modelId], variantIds: [limit.variantId], marketCodes: [limit.marketCode],
        years: { from: limit.year, to: limit.year }, validUntil: new Date(review.validUntil),
      }, scope)) continue;
      const key = JSON.stringify([limit.protocolId, limit.readingId, limit.unit]);
      const values = available.get(key) ?? new Map<number, string>();
      values.set(limit.value, reference);
      available.set(key, values);
    }
  }
  return findings.map(({ measurement, ...finding }) => {
    if (!measurement || new Set(measurement.readings.map(({ id }) => id)).size !== measurement.readings.length) return finding;
    const readings = measurement.readings.flatMap(({ unit, id, value }) => {
      // Leave missing and conflicting limits unresolved.
      const matches = available.get(JSON.stringify([measurement.protocolId, id, unit]));
      if (!matches || matches.size !== 1) return [];
      const [limit, limitReference] = matches.entries().next().value!;
      return [{ id, unit, value, limit, limitReference }];
    });
    return { ...finding, measurement: { conditions: measurement.conditions, readings } };
  });
}
