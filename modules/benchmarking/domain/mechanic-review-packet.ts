import { createHash } from "node:crypto";
import { z } from "zod";
import { mechanicDecisionSchema, mechanicEvaluationRubricSchema, mechanicReviewDraftSchema, mechanicTrainingManifestSchema } from "./mechanic-training";

const reviewerReference = z.string().trim().min(1).max(160);
const signoffSchema = z.strictObject({
  draftSha256: z.string().regex(/^[a-f0-9]{64}$/),
  reviewer: reviewerReference,
  reference: reviewerReference,
  decisions: z.array(z.strictObject({
    caseId: z.string(),
    expected: mechanicDecisionSchema,
    evaluationRubric: mechanicEvaluationRubricSchema.optional(),
  })).min(2).max(2000),
});

function readDraft(raw: string) {
  return {
    draft: mechanicReviewDraftSchema.parse(JSON.parse(raw)),
    draftSha256: createHash("sha256").update(raw).digest("hex"),
  };
}

export function createMechanicReviewPacket(rawDraft: string) {
  const { draft, draftSha256 } = readDraft(rawDraft);
  return {
    edition: draft.edition,
    mode: draft.mode,
    draftSha256,
    sources: draft.sources.map(({ id, revision, license }) => ({ id, revision, license })),
    cases: draft.cases.map(({ id, caseSourceId, input }) => ({ id, caseSourceId, input })),
  };
}

export function createMechanicSignoffTemplate(rawDraft: string) {
  const { draft, draftSha256 } = readDraft(rawDraft);
  return {
    draftSha256,
    reviewer: "",
    reference: "",
    decisions: draft.cases.map(({ id }) => ({ caseId: id, expected: null })),
  };
}

export function mergeMechanicSignoff(rawDraft: string, rawSignoff: string) {
  const { draft, draftSha256 } = readDraft(rawDraft);
  const signoff = signoffSchema.parse(JSON.parse(rawSignoff));
  if (signoff.draftSha256 !== draftSha256) throw new Error("The sign-off does not match this draft fingerprint.");
  const decisions = new Map(signoff.decisions.map(({ caseId, ...decision }) => [caseId, decision]));
  if (decisions.size !== signoff.decisions.length || decisions.size !== draft.cases.length || draft.cases.some(({ id }) => !decisions.has(id))) {
    throw new Error("Sign-off must include exactly one completed decision for every draft case.");
  }
  const cases = draft.cases.map(({ author, ...item }) => ({
    ...item,
    review: { author, reviewer: signoff.reviewer, reference: signoff.reference },
    ...decisions.get(item.id),
  }));
  return mechanicTrainingManifestSchema.parse({ ...draft, cases });
}
