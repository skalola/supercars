import { z } from "zod";

const reference = z.string().trim().min(1).max(160);
const code = z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/);
const year = z.number().int().min(1886).max(2200);
const shareableUrl = z.string().url().max(500).refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
});
const rule = z.strictObject({
  code,
  modelId: reference,
  yearFrom: year,
  yearTo: year,
  marketCode: z.string().regex(/^[A-Z]{2}$/).nullable(),
  variantId: reference.nullable(),
  equipmentCodes: z.array(reference).max(12),
  symptomCode: code,
  kind: z.enum(["POSSIBLE_CAUSE", "SUGGESTED_INSPECTION"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "IMMEDIATE"]),
  title: z.string().trim().min(1).max(180),
  verificationCheck: z.string().trim().min(1).max(500),
  evidenceLocator: reference,
});

export const mechanicReviewedMetadata = {
  source: z.strictObject({
    code, revision: reference, name: reference, url: shareableUrl,
    sourceType: z.enum(["OEM", "SERVICE_PROVIDER", "PART_MANUFACTURER", "TRUSTED_REFERENCE"]),
    license: reference, rightsReference: reference, organizationId: reference.nullable(),
    approvedUses: z.array(z.enum(["CONSUMER_DISPLAY", "MANUFACTURER_DISPLAY", "B2B_DISPLAY", "B2B_API", "TRAINING"])).min(1).max(5),
  }),
  review: z.strictObject({
    author: reference, reviewer: reference, reviewReference: reference,
    reviewedAt: z.string().datetime({ offset: true }), validUntil: z.string().datetime({ offset: true }),
  }),
};

export const mechanicKnowledgeBundleSchema = z.strictObject({
  ...mechanicReviewedMetadata,
  rules: z.array(rule).min(1).max(50),
}).superRefine(({ review, rules }, ctx) => {
  if (review.author.toLowerCase() === review.reviewer.toLowerCase()) {
    ctx.addIssue({ code: "custom", path: ["review", "reviewer"], message: "A separate reviewer is required." });
  }
  if (Date.parse(review.validUntil) <= Date.parse(review.reviewedAt)) {
    ctx.addIssue({ code: "custom", path: ["review", "validUntil"], message: "Expiration must follow review." });
  }
  if (new Set(rules.map(({ code }) => code)).size !== rules.length || rules.some(({ yearFrom, yearTo }) => yearFrom > yearTo)) {
    ctx.addIssue({ code: "custom", path: ["rules"], message: "Use unique rule codes and valid year bounds." });
  }
});

export type MechanicKnowledgeBundle = z.infer<typeof mechanicKnowledgeBundleSchema>;
