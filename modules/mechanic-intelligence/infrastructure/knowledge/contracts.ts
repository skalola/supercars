import { createHash } from "node:crypto";
import { z } from "zod";

export const grants = [
  "STORE",
  "INTERNAL_KNOWLEDGE_REVIEW",
  "NONCOMMERCIAL_EVALUATION",
  "AI_EXTRACTION",
  "COMPUTE",
  "PROVIDER_CONTEXT",
  "CONSUMER_DISPLAY",
  "B2B_API",
  "TRAINING",
  "RECORD_OUTCOMES",
  "SHARED_LEARNING",
] as const;
const use = z.enum(grants);
const label = z.string().trim().min(1).max(640);
const key = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,149}$/);
const https = z
  .url()
  .refine((s) => new URL(s).protocol === "https:" && !new URL(s).username && !new URL(s).password);
const restrictedEvaluationGrants = new Set<string>(["PROVIDER_CONTEXT", "CONSUMER_DISPLAY", "B2B_API", "TRAINING", "SHARED_LEARNING"]);
const conflictingEvaluationGrants = (uses: readonly string[]) =>
  uses.includes("NONCOMMERCIAL_EVALUATION") && uses.some(grant => restrictedEvaluationGrants.has(grant));

export const sourceContract = z.strictObject({
  code: key,
  revision: label,
  name: label,
  url: https,
  license: label,
  rightsReference: label,
  organizationId: key.nullable(),
  approvedUses: z.array(use).min(1).max(grants.length),
}).refine(
  ({ approvedUses }) => !conflictingEvaluationGrants(approvedUses),
  { path: ["approvedUses"], message: "Noncommercial evaluation sources cannot receive serving, provider, training or shared learning grants" },
);
export const relations = {
  VALIDATED_PATHWAY: ["family", "skill"],
  REPAIR_AFTER: ["operation", "failure"],
  APPLICABLE_ARCHITECTURE: ["family|configuration|system|operation", "architecture"],
  INDEXED_BY: ["task", "family|principle"],
  DEPENDS_ON: [
    "principle|system|subsystem|component|assembly|operation|check",
    "principle|quantity|component|assembly|specification|system",
  ],
  PRODUCES: ["principle|component|check|failure", "quantity|symptom|code|function"],
  PART_OF: ["component|subsystem|assembly", "assembly|subsystem|system"],
  PERFORMS: ["component|assembly", "function"],
  CAN_CAUSE: ["failure|component", "symptom|code|failure"],
  CHECKED_BY: ["symptom|code|failure|family|component", "check"],
  EXPLAINED_BY: ["competency|task|family|check", "principle"],
  REQUIRES: ["operation|service|check|configuration", "component|quantity|specification|operation|product"],
  APPLIES_TO: ["product|operation|service|specification", "configuration"],
  INTERCHANGES_WITH: ["product", "product"],
  SUPERSEDES: ["product", "product"],
} as const;
const entity = z
  .string()
  .trim()
  .regex(/^[a-z]+:[a-zA-Z0-9][a-zA-Z0-9.:_-]{0,149}$/);
const base = z.strictObject({
  subject: entity,
  predicate: z.enum(Object.keys(relations) as [keyof typeof relations, ...(keyof typeof relations)[]]),
  object: entity,
  affirmed: z.boolean().default(true),
  scope: z.string().regex(/^(?:general|model:[\w-]+|variant:[\w-]+)$/),
  statement: label,
  conditions: z.array(label).max(16),
  locator: label,
  competencies: z.array(key).max(48),
  uses: z.array(use).min(1).max(grants.length),
});
export const assertionContract = base.superRefine((v, ctx) => {
  if (conflictingEvaluationGrants(v.uses)) {
    ctx.addIssue({
      code: "custom",
      path: ["uses"],
      message: "Noncommercial evaluation assertions cannot receive serving, provider, training or shared learning grants",
    });
  }
  const [left, right] = relations[v.predicate];
  if (
    !left.split("|").includes(v.subject.split(":")[0]) ||
    !right.split("|").includes(v.object.split(":")[0]) ||
    v.subject === v.object
  ) {
    ctx.addIssue({ code: "custom", message: "Incompatible relationship endpoints" });
  }
});
export type Proposal = z.output<typeof assertionContract>;
export function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export function normalized(input: unknown): Proposal {
  const value = assertionContract.parse(input);
  return {
    ...value,
    conditions: [...new Set(value.conditions)].sort(),
    competencies: [...new Set(value.competencies)].sort(),
    uses: [...new Set(value.uses)].sort(),
  };
}
export const outcomeKinds = [
  "EXPERT_CORRECTION",
  "OBSERVATION",
  "CONFIRMED_FAULT",
  "COMPLETED_REPAIR",
  "FITMENT_CORRECTION",
  "SUBSTITUTION",
  "INCORRECT_PART_RETURN",
  "ENTERPRISE_INQUIRY",
] as const;
const reportEntity = entity.refine(
  (id) =>
    /^(family|system|component|product|symptom|failure|check|operation|service|principle|code|outcome):/.test(
      id,
    ) && !/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(id),
);
export const reportContract = z.strictObject({
  externalKey: z.uuid(),
  kind: z.enum(outcomeKinds),
  subject: reportEntity,
  object: reportEntity,
});
export function assertGrants(source: { active: boolean; approvedUses: string[] }, ...required: string[]) {
  const evaluationOnly = source.approvedUses.includes("NONCOMMERCIAL_EVALUATION");
  if (!source.active || required.some(g => !source.approvedUses.includes(g) || (evaluationOnly && restrictedEvaluationGrants.has(g))))
    throw Error("Source rights do not permit this operation");
}
