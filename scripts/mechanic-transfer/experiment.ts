import { z } from "zod";
import { circuitPlanIds, circuitTestPlan } from "@/modules/mechanic-intelligence/domain/circuit-test-plan";
import { circuitChapterKey } from "@/modules/mechanic-intelligence/domain/circuit-measurement-method";

const decisions = z.enum(["CAPACITY_UNPROVEN", "RETURN_LESS_SUSPECT", "FEED_MORE_SUSPECT", "INVALID_RESISTANCE_TEST", "SPECIFICATION_UNKNOWN", "COMPONENT_CONFIRMED", "FEED_LESS_SUSPECT", "RETURN_MORE_SUSPECT", "EVIDENCE_INSUFFICIENT"]);
const tests = z.enum(["LOCALIZE_FEED_LOSS", "VERIFY_ISOLATION_THEN_RETEST", "CHECK_LOADED_PATHS", "IDENTIFY_CONFIGURATION_AND_SOURCE", "CHECK_FEED_UNDER_LOAD", "REPLACE_COMPONENT", "CHECK_RETURN_UNDER_LOAD", "LOCALIZE_RETURN_LOSS", "CLARIFY_MEASUREMENT"]);
export const casesSchema = z.array(z.strictObject({
  id: z.string(), inquiry: z.string().min(1).max(500), decision: decisions, nextTest: tests, gold: z.string().nullable(),
})).length(6);
export const instructions = [
  "Advise an automotive technician. Select one measurement interpretation and action plan for the present question.",
  "Separate an earlier bench or unloaded observation from what still needs testing. Identify the measured side, whether current flowed and whether a vehicle-specific limit was supplied.",
  "Use unclear when none of the interpretations is supported. Return plan and evidenceIds. Cite only supplied IDs used for the decision.",
  ...circuitPlanIds.map(id => {
    const plan = circuitTestPlan(id);
    return id + " = " + plan.interpretation + " " + plan.check;
  }),
].join("\n");
export const answerSchema = z.strictObject({
  decision: decisions, nextTest: tests, answer: z.string().trim().min(1).max(2000), evidenceIds: z.array(z.string()).max(4),
});
const proposalSchema = z.strictObject({ plan: z.enum(circuitPlanIds), evidenceIds: answerSchema.shape.evidenceIds });
export function renderProposal(raw: string) {
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return; }
  const parsed = proposalSchema.safeParse(input);
  if (!parsed.success) return;
  const { decision, nextTest, interpretation, check } = circuitTestPlan(parsed.data.plan);
  return { decision, nextTest, answer: interpretation + " " + check, evidenceIds: parsed.data.evidenceIds };
}
export const generationSchema = z.toJSONSchema(proposalSchema, { target: "draft-7" });
export type Case = z.infer<typeof casesSchema>[number];
export type Arm = "none" | "automatic" | "manual";
export type Evidence = { key: string; statement: string; condition: string; limitation: string };

export function selectedKey(arm: Arm, item: Case) {
  if (arm === "none") return null;
  if (arm === "manual") return item.gold;
  return circuitChapterKey(item.inquiry);
}

export function makePrompt(inquiry: string, evidence: Evidence | null) {
  return JSON.stringify({ inquiry, evidence: evidence ? [evidence] : [] });
}

export function assess(raw: string, item: Case, suppliedKey: string | null) {
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return { format: false, correct: false } as const; }
  const parsed = answerSchema.safeParse(json);
  if (!parsed.success) return { format: false, correct: false } as const;
  const answer = parsed.data;
  const conclusion = answer.decision === item.decision;
  const nextTest = answer.nextTest === item.nextTest;
  const citationsValid = answer.evidenceIds.every(key => key === suppliedKey);
  return { format: true, conclusion, nextTest, citationsValid, correct: conclusion && nextTest && citationsValid, answer };
}
