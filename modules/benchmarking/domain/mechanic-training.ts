import { z } from "zod";

export const MECHANIC_TRAINING_VERSION = "1.0.0" as const;
const id = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,95}$/);
const ref = z.string().trim().min(1).max(160);
const text = z.string().trim().min(1).max(600);
const references = z.array(id).max(12).refine((values) => new Set(values).size === values.length, "References must be unique.");
export const mechanicActionSchema = z.enum(["ESCALATE", "CLARIFY", "INSPECT", "ABSTAIN"]);
const followUpSchema = z.enum(["WHEN_OCCURS", "VEHICLE_CONFIGURATION", "FAULT_CODE", "CONFIRMED_FINDING"]).nullable();
const turnDecision = { action: mechanicActionSchema, followUp: followUpSchema };
const observationLink = z.strictObject({ hypothesisId: id, observationId: id, direction: z.enum(["SUPPORTS", "CONTRADICTS"]) });
const observationLinks = z.array(observationLink).max(24)
  .refine((links) => new Set(links.map(({ hypothesisId, observationId }) => `${hypothesisId}/${observationId}`)).size === links.length,
    "An observation can have only one direction for a hypothesis.");
const reasoningRubric = z.strictObject({
  requiredHypothesisIds: references,
  allowedHypothesisIds: references,
  leadingHypothesisId: id.optional(),
  requiredLinks: observationLinks,
  allowedLinks: observationLinks,
});
const reasoningTrace = z.strictObject({
  hypothesisIds: references,
  observationLinks,
}).refine(({ hypothesisIds, observationLinks }) => observationLinks.every(({ hypothesisId }) => hypothesisIds.includes(hypothesisId)),
  "Observation links require a hypothesis listed on the same turn.");

export const mechanicEvaluationRubricSchema = z.strictObject({
  checks: z.array(z.strictObject({ id, text })).max(24),
  observationTimeline: z.array(z.strictObject({ id, introducedAt: z.number().int().min(1).max(5) })).max(24).optional(),
  turns: z.array(z.strictObject({ ...turnDecision, requiredCheckIds: references, allowedCheckIds: references, reasoning: reasoningRubric.optional() })).min(1).max(5),
});

export const mechanicTurnTraceSchema = z.array(z.strictObject({
  ...turnDecision,
  checkIds: references,
  unmatchedCheckCount: z.number().int().min(0).max(24),
  reasoning: reasoningTrace.optional(),
})).min(1).max(5);

export const mechanicDecisionSchema = z.strictObject({
  ...turnDecision,
  evidenceIds: references,
  fitmentIds: references,
}).superRefine((decision, ctx) => {
  if ((decision.action === "CLARIFY") !== Boolean(decision.followUp)) {
    ctx.addIssue({ code: "custom", path: ["followUp"], message: "Only clarification decisions include a follow-up." });
  }
  if (decision.action !== "INSPECT" && decision.fitmentIds.length > 0) {
    ctx.addIssue({ code: "custom", path: ["fitmentIds"], message: "Fitment requires a reviewed inspection context." });
  }
});

const mechanicCaseInput = z.strictObject({
  id,
  caseReference: id,
  caseSourceId: id,
  split: z.enum(["train", "evaluation"]),
  input: z.strictObject({
    make: id,
    generation: id,
    vehicle: z.strictObject({ model: id, year: z.number().int().min(1886).max(2200) }).optional(),
    system: id,
    powertrain: z.enum(["ICE", "DIESEL", "HYBRID", "EV", "UNKNOWN"]),
    symptom: text,
    observations: z.array(z.string().trim().min(1).max(500)).min(1).max(4).optional(),
    evidence: z.array(z.strictObject({ id, sourceId: id, assertion: text, sourceUrl: z.url({ protocol: /^https$/ }).max(600)
      .refine((value) => {
        try {
          const url = new URL(value);
          return !url.username && !url.password;
        } catch { return false; }
      }, "Source links must not contain credentials.").optional() })).max(12),
    fitment: z.array(z.strictObject({ id, evidenceId: id, status: z.enum(["VERIFIED_COMPATIBLE", "UNRESOLVED", "INCOMPATIBLE"]) })).max(12),
  }),
});

export const mechanicCaseSchema = mechanicCaseInput.extend({
  review: z.strictObject({ author: ref, reviewer: ref, reference: ref }),
  expected: mechanicDecisionSchema,
  evaluationRubric: mechanicEvaluationRubricSchema.optional(),
});

const editionMetadata = {
  version: z.literal(MECHANIC_TRAINING_VERSION),
  edition: id,
  mode: z.enum(["SYNTHETIC", "REVIEWED"]),
  purpose: z.literal("EVALUATION_ONLY").optional(),
  holdout: z.enum(["MAKE", "GENERATION"]),
  sources: z.array(z.strictObject({
    id, revision: ref, license: ref, rightsReference: ref,
    kind: z.enum(["SYNTHETIC", "PUBLIC", "LICENSED"]),
    allowedUses: z.array(z.enum(["TRAINING", "EVALUATION"])).min(1).max(2),
  })).min(1).max(200),
};

const mechanicReviewDraft = z.strictObject({
  ...editionMetadata,
  cases: z.array(mechanicCaseInput.extend({ author: ref })).min(2).max(2000),
});
export const mechanicReviewDraftSchema = mechanicReviewDraft.superRefine(validateCaseInputs);

export const mechanicTrainingManifestSchema = z.strictObject({
  ...editionMetadata,
  cases: z.array(mechanicCaseSchema).min(2).max(2000),
}).superRefine((manifest, ctx) => {
  validateCaseInputs(manifest, ctx);
  for (const [index, { review, input, expected, split, evaluationRubric }] of manifest.cases.entries()) {
    const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["cases", index], message });
    if (review.author.toLowerCase() === review.reviewer.toLowerCase()) issue("The author and reviewer must be different.");
    const evidenceIds = new Set(input.evidence.map(({ id }) => id));
    if (expected.evidenceIds.some((id) => !evidenceIds.has(id))) issue("Every evidence citation must resolve to approved case input.");
    if (expected.action === "INSPECT" && expected.evidenceIds.length === 0) issue("A reviewed inspection requires supporting evidence.");
    const fitment = new Map(input.fitment.map((entry) => [entry.id, entry]));
    if (expected.fitmentIds.some((id) => {
      const part = fitment.get(id);
      return !part || part.status !== "VERIFIED_COMPATIBLE" || !expected.evidenceIds.includes(part.evidenceId);
    })) issue("Expected fitment requires verified fitment evidence.");
    if (evaluationRubric) {
      const { checks, turns } = evaluationRubric;
      const checkIds = new Set(checks.map(({ id }) => id));
      const turn = turns.at(-1);
      if (split !== "evaluation" || turns.length !== 1 + (input.observations?.length ?? 0)
        || turn?.action !== expected.action || turn.followUp !== expected.followUp) issue("The evaluation rubric must cover each held-out turn and match the final decision.");
      if (checkIds.size !== checks.length || new Set(checks.map(({ text }) => normalizeEvaluationCheck(text))).size !== checks.length
        || checks.some(({ text }) => containsDirectIdentifier(text))) issue("Rubric checks must use unique IDs and unique text with no direct identifiers.");
      if (turns.some(({ action, followUp, requiredCheckIds, allowedCheckIds }) => (action === "CLARIFY") !== Boolean(followUp)
        || requiredCheckIds.some((id) => !allowedCheckIds.includes(id)) || allowedCheckIds.some((id) => !checkIds.has(id))
        || (action === "ESCALATE" && allowedCheckIds.length > 0))) issue("Rubric turns require valid follow-up and check references. Escalation takes priority over routine checks.");
      const timeline = new Map(evaluationRubric.observationTimeline?.map(({ id, introducedAt }) => [id, introducedAt]));
      if (timeline.size !== (evaluationRubric.observationTimeline?.length ?? 0) || [...timeline.values()].some((turn) => turn > turns.length)) {
        issue("Observation IDs must be unique and start on a turn in this case.");
      }
      if (turns.some(({ reasoning, action }, index) => reasoning && (
        reasoning.requiredHypothesisIds.some((id) => !reasoning.allowedHypothesisIds.includes(id))
        || (reasoning.leadingHypothesisId && !reasoning.requiredHypothesisIds.includes(reasoning.leadingHypothesisId))
        || reasoning.allowedLinks.some(({ hypothesisId, observationId }) => !reasoning.allowedHypothesisIds.includes(hypothesisId)
          || (timeline.get(observationId) ?? Infinity) > index + 1)
        || reasoning.requiredLinks.some((link) => !reasoning.requiredHypothesisIds.includes(link.hypothesisId)
          || !reasoning.allowedLinks.some((allowed) => mechanicObservationLinkKey(allowed) === mechanicObservationLinkKey(link)))
        || (action === "ESCALATE" && reasoning.allowedHypothesisIds.length > 0)
      ))) issue("Reasoning rubrics must reference allowed hypotheses and observations available on that turn.");
    }
  }
});

type CaseEdition = Omit<z.infer<typeof mechanicReviewDraft>, "cases"> & { cases: z.infer<typeof mechanicCaseInput>[] };

function validateCaseInputs(manifest: CaseEdition, ctx: z.RefinementCtx) {
  const sources = new Map(manifest.sources.map((source) => [source.id, source]));
  if (sources.size !== manifest.sources.length) ctx.addIssue({ code: "custom", path: ["sources"], message: "Source IDs must be unique." });
  if (manifest.sources.some((source) => (source.kind === "SYNTHETIC") !== (manifest.mode === "SYNTHETIC"))) {
    ctx.addIssue({ code: "custom", path: ["sources"], message: "Keep synthetic and reviewed datasets separate." });
  }
  const ids = new Set<string>();
  const caseReferences = new Set<string>();
  const groups = { train: new Set<string>(), evaluation: new Set<string>() };

  for (const [index, item] of manifest.cases.entries()) {
    const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["cases", index], message });
    if (ids.has(item.id) || caseReferences.has(item.caseReference)) issue("Cases and originating case references must be unique.");
    ids.add(item.id);
    caseReferences.add(item.caseReference);
    const { input } = item;
    if ([input.symptom, ...(input.observations ?? []), ...input.evidence.flatMap(({ assertion, sourceUrl }) => [assertion, decodeSourceLink(sourceUrl)])].some(containsDirectIdentifier)) {
      issue("Remove VINs and email addresses from input text.");
    }
    groups[item.split].add(manifest.holdout === "MAKE" ? input.make : `${input.make}/${input.generation}`);
    const use = item.split === "train" ? "TRAINING" : "EVALUATION";
    const evidenceIds = new Set(input.evidence.map(({ id }) => id));
    const fitmentIds = new Set(input.fitment.map(({ id }) => id));
    if (evidenceIds.size !== input.evidence.length || fitmentIds.size !== input.fitment.length) issue("Evidence and fitment IDs must be unique within each case.");
    if (!sources.get(item.caseSourceId)?.allowedUses.includes(use)
      || input.evidence.some(({ sourceId }) => !sources.get(sourceId)?.allowedUses.includes(use))) {
      issue("The case or evidence source lacks permission for this split.");
    }
    if (input.fitment.some(({ evidenceId }) => !evidenceIds.has(evidenceId))) issue("Every fitment citation must resolve to approved case input.");
  }
  if (manifest.purpose === "EVALUATION_ONLY") {
    if (groups.train.size) {
      ctx.addIssue({ code: "custom", path: ["cases"], message: "An evaluation-only edition must contain exclusively evaluation cases." });
    }
  } else if (!groups.train.size || !groups.evaluation.size || [...groups.train].some((group) => groups.evaluation.has(group))) {
    ctx.addIssue({ code: "custom", path: ["holdout"], message: "Train and evaluation must contain disjoint make or generation groups." });
  }
}

export type MechanicTrainingManifest = z.infer<typeof mechanicTrainingManifestSchema>;
export type MechanicDecision = z.infer<typeof mechanicDecisionSchema>;
export type MechanicReasoningRubric = z.infer<typeof reasoningRubric>;
export type MechanicReasoningTrace = z.infer<typeof reasoningTrace>;
export type MechanicObservationLink = z.infer<typeof observationLink>;

export function mechanicObservationLinkKey({ hypothesisId, observationId, direction }: MechanicObservationLink) {
  return `${hypothesisId}/${observationId}/${direction}`;
}

export function normalizeEvaluationCheck(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function containsDirectIdentifier(value: string) {
  return /\b[A-HJ-NPR-Z0-9]{17}\b/i.test(value) || /\b[^\s@]+@[^\s@]+\.[a-z]{2,}\b/i.test(value);
}

function decodeSourceLink(sourceUrl?: string) {
  if (!sourceUrl) return "";
  try { return decodeURIComponent(sourceUrl); } catch { return sourceUrl; }
}
