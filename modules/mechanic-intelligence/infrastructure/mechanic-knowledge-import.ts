import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { mechanicKnowledgeBundleSchema } from "../domain/knowledge-bundle";
import { checkMechanicSourceRevision } from "./mechanic-source-revision";

export async function importReviewedMechanicKnowledge(db: PrismaClient, input: unknown, now = new Date()) {
  const bundle = mechanicKnowledgeBundleSchema.parse(input);
  const { source, rules, review } = bundle;
  const reviewedAt = new Date(review.reviewedAt);
  const validUntil = new Date(review.validUntil);
  if (reviewedAt > now || validUntil <= now) throw new Error("Supply a completed, current independent review.");

  const digest = createHash("sha256").update(JSON.stringify(bundle)).digest("hex");
  return db.$transaction(async (tx) => {
    const revision = await checkMechanicSourceRevision(tx, { code: source.code, revision: source.revision }, digest);
    if (revision) return { sourceId: revision.id, addedRules: 0, active: revision.active };
    const modelIds = [...new Set(rules.map(({ modelId }) => modelId))];
    const models = await tx.model.findMany({ where: { id: { in: modelIds } }, select: { id: true } });
    if (models.length !== modelIds.length) throw new Error("A rule references an unknown catalog model.");
    const variantIds = [...new Set(rules.flatMap(({ variantId }) => variantId === null ? [] : [variantId]))];
    if (variantIds.length) {
      const variants = await tx.modelVariant.findMany({ where: { id: { in: variantIds } }, select: { id: true, modelId: true } });
      const modelByVariant = new Map(variants.map(({ id, modelId }) => [id, modelId]));
      if (rules.some(({ variantId, modelId }) => variantId !== null && modelByVariant.get(variantId) !== modelId)) {
        throw new Error("A rule references a variant outside its catalog model.");
      }
    }
    const created = await tx.mechanicKnowledgeSource.create({
      data: { ...source, digest, rules: { createMany: {
        data: rules.map((rule) => ({ ...rule, author: review.author, reviewer: review.reviewer, reviewReference: review.reviewReference, reviewedAt, validUntil })),
      } } },
      select: { id: true },
    });
    return { sourceId: created.id, addedRules: rules.length, active: true };
  });
}
