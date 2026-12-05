import { z } from "zod";
import { circuitChapterKey } from "@/modules/mechanic-intelligence/domain/circuit-measurement-method";

const decisions = z.enum(["CAPACITY_UNPROVEN", "RETURN_LESS_SUSPECT", "FEED_MORE_SUSPECT", "INVALID_RESISTANCE_TEST", "SPECIFICATION_UNKNOWN", "COMPONENT_CONFIRMED"]);
const tests = z.enum(["LOCALIZE_FEED_LOSS", "VERIFY_ISOLATION_THEN_RETEST", "CHECK_LOADED_PATHS", "IDENTIFY_CONFIGURATION_AND_SOURCE", "CHECK_FEED_UNDER_LOAD", "REPLACE_COMPONENT"]);
export const casesSchema = z.array(z.strictObject({
  id: z.string(), inquiry: z.string().min(1).max(500), decision: decisions, nextTest: tests, gold: z.string().nullable(),
})).length(6);
export const instructions = [
  "You advise an automotive technician. Interpret only the reported measurements and configuration. Choose the best conclusion and next test.",
  "Reply with one JSON object containing decision, nextTest, answer (one or two sentences explaining why), and evidenceIds (an array of supplied IDs actually used).",
  "decision must be one of " + decisions.options.join(", ") + ".",
  "nextTest must be one of " + tests.options.join(", ") + ".",
  "Give one concrete next check. Separate what was measured from assumptions and defer application-specific thresholds to the identified service procedure.",
  "Use an empty array when no supplied evidence was used. A source may be irrelevant or insufficient. Do not invent limits.",
].join(" ");
export const answerSchema = z.strictObject({
  decision: decisions, nextTest: tests, answer: z.string().trim().min(1).max(2000), evidenceIds: z.array(z.string()).max(4),
});
export const generationSchema = z.toJSONSchema(answerSchema, { target: "draft-7" });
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
