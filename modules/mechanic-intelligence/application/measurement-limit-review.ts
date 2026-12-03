import { createHash } from "node:crypto";
import { z } from "zod";
import { mechanicReviewedMetadata } from "../domain/knowledge-bundle";
import { measurementLimitDraftSchema, measurementRequirementsForFamily, reviewedMeasurementLimitBundleSchema } from "../domain/reviewed-measurement-limits";

const signoffSchema = mechanicReviewedMetadata.review.omit({ author: true }).extend({
  packetSha256: z.string().regex(/^[a-f0-9]{64}$/),
});

export function prepareMeasurementLimitReview(rawDraft: string) {
  const draft = measurementLimitDraftSchema.parse(JSON.parse(rawDraft));
  const requirements = [...new Set(draft.limits.map(({ familyId }) => familyId))].map((familyId) => ({
    familyId,
    findings: measurementRequirementsForFamily(familyId).filter(({ readings, prerequisiteMinimums }) =>
      draft.limits.some((limit) => limit.familyId === familyId && [...readings, ...(prerequisiteMinimums ?? [])]
        .some(({ id, unit }) => id === limit.readingId && unit === limit.unit))),
  }));
  const packetSha256 = createHash("sha256").update(JSON.stringify({ draft, requirements })).digest("hex");
  return {
    packet: { ...draft, requirements, packetSha256 },
    template: { packetSha256, reviewer: "", reviewReference: "", reviewedAt: "", validUntil: "" },
  };
}

export function mergeMeasurementLimitSignoff(rawDraft: string, rawSignoff: string) {
  const { packet } = prepareMeasurementLimitReview(rawDraft);
  const { packetSha256, ...signoff } = signoffSchema.parse(JSON.parse(rawSignoff));
  if (packetSha256 !== packet.packetSha256) throw new Error("Sign-off does not match the current measurement-limit review packet.");
  return reviewedMeasurementLimitBundleSchema.parse({
    source: packet.source, limits: packet.limits, review: { author: packet.author, ...signoff },
  });
}
