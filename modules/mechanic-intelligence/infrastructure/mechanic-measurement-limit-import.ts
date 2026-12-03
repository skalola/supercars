import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { reviewedMeasurementLimitBundleSchema } from "../domain/reviewed-measurement-limits";
import { checkMechanicSourceRevision } from "./mechanic-source-revision";

export async function importReviewedMeasurementLimits(db: PrismaClient, input: unknown, now = new Date()) {
  const bundle = reviewedMeasurementLimitBundleSchema.parse(input);
  const { source, review, limits } = bundle;
  const reviewedAt = new Date(review.reviewedAt);
  const validUntil = new Date(review.validUntil);
  if (reviewedAt > now || validUntil <= now) throw new Error("Supply a completed, current independent review.");
  const digest = createHash("sha256").update(JSON.stringify(bundle)).digest("hex");
  const variantIds = [...new Set(limits.map(({ variantId }) => variantId))];

  return db.$transaction(async (tx) => {
    const revision = await checkMechanicSourceRevision(tx, { code: source.code, revision: source.revision }, digest);
    if (revision) return { sourceId: revision.id, addedLimits: 0, active: revision.active };

    const variants = await tx.modelVariant.findMany({
      where: { id: { in: variantIds } },
      select: {
        id: true, modelId: true, productionStartYear: true, productionEndYear: true,
        model: { select: { productionStartYear: true, productionEndYear: true, make: { select: { slug: true } } } },
      },
    });
    const byId = new Map(variants.map((variant) => [variant.id, variant]));
    for (const { variantId, modelId, makeSlug, year } of limits) {
      const variant = byId.get(variantId);
      if (!variant || variant.modelId !== modelId || variant.model.make.slug !== makeSlug
        || [variant, variant.model].some(({ productionStartYear, productionEndYear }) =>
          (productionStartYear !== null && year < productionStartYear) || (productionEndYear !== null && year > productionEndYear))) {
        throw new Error("A limit references a make, model, variant, or year outside the catalog configuration.");
      }
    }

    const created = await tx.mechanicKnowledgeSource.create({
      data: { ...source, digest, measurementLimits: { createMany: {
        data: limits.map((limit) => ({ ...limit, ...review, reviewedAt, validUntil })),
      } } },
      select: { id: true },
    });
    return { sourceId: created.id, addedLimits: limits.length, active: true };
  });
}
