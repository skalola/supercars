import { z } from "zod";
import { observationChoices, planForObservation, type CircuitObservation } from "@/modules/mechanic-intelligence/domain/circuit-observation";
import { groundCircuitObservation } from "@/modules/mechanic-intelligence/domain/circuit-report-facts";
import { circuitTestPlan } from "@/modules/mechanic-intelligence/domain/circuit-test-plan";
import { circuitChapterKey } from "@/modules/mechanic-intelligence/domain/circuit-measurement-method";

const decisions = z.enum(["CAPACITY_UNPROVEN", "RETURN_LESS_SUSPECT", "FEED_MORE_SUSPECT", "INVALID_RESISTANCE_TEST", "SPECIFICATION_UNKNOWN", "COMPONENT_CONFIRMED", "FEED_LESS_SUSPECT", "RETURN_MORE_SUSPECT", "EVIDENCE_INSUFFICIENT"]);
const tests = z.enum(["LOCALIZE_FEED_LOSS", "VERIFY_ISOLATION_THEN_RETEST", "CHECK_LOADED_PATHS", "IDENTIFY_CONFIGURATION_AND_SOURCE", "CHECK_FEED_UNDER_LOAD", "REPLACE_COMPONENT", "CHECK_RETURN_UNDER_LOAD", "LOCALIZE_RETURN_LOSS", "CLARIFY_MEASUREMENT"]);
const measurementSchema = z.strictObject({
  meter: z.enum(observationChoices.meter), probeA: z.enum(observationChoices.probeA), probeB: z.enum(observationChoices.probeB),
  load: z.enum(observationChoices.load), comparison: z.enum(observationChoices.comparison), question: z.enum(observationChoices.question),
});
export const casesSchema = z.array(z.strictObject({
  id: z.string(), inquiry: z.string().min(1).max(500), decision: decisions, nextTest: tests, gold: z.string().nullable(), measurement: measurementSchema.optional(),
})).length(6);
export const instructions = [
  "Extract the test actually performed and the decision the technician is requesting. Do not propose a repair. Use UNKNOWN for missing facts, including unrecorded probe locations.",
  "meter: VOLTAGE, RESISTANCE, CONTINUITY or UNKNOWN. probeA/probeB: BATTERY_POS, BATTERY_NEG, LOAD_FEED (equipment supply terminal), LOAD_RETURN (equipment ground terminal or housing), LOOSE_END (detached cable end), OTHER or UNKNOWN.",
  "load at measurement: OPERATING (working current flowing), ENERGIZED (external voltage present, load current unestablished), UNLOADED (load off or unplugged), ISOLATED (disconnected from any power source) or UNKNOWN.",
  "comparison: ABOVE_LIMIT or WITHIN_LIMIT only for a reported comparison with the applicable specification. Otherwise NO_COMPARISON.",
  "question: INTERPRET_TEST for validity, significance or where to test next; FEED_CAPACITY, RETURN_CAPACITY or CIRCUIT_CAPACITY for a question about carrying operating current; SERVICE_LIMIT for a requested specification; otherwise UNKNOWN.",
  "citation: NONE or the key of supplied evidence you used. A general reference cannot supply missing vehicle observations.",
].join("\n");
export const answerSchema = z.strictObject({
  decision: decisions, nextTest: tests, answer: z.string().trim().min(1).max(2000), evidenceIds: z.array(z.string()).max(4),
});
export function proposalSchema(key: string | null) {
  return measurementSchema.extend({ citation: key ? z.enum(["NONE", key]) : z.literal("NONE") });
}

export function renderProposal(raw: string, suppliedKey: string | null, inquiry?: string) {
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return; }
  const parsed = proposalSchema(suppliedKey).safeParse(input);
  if (!parsed.success) return;
  const { citation, ...extracted } = parsed.data;
  const measurement = inquiry === undefined ? extracted : groundCircuitObservation(inquiry, extracted);
  const { decision, nextTest, interpretation, check } = circuitTestPlan(planForObservation(measurement));
  return { measurement, answer: { decision, nextTest, answer: interpretation + " " + check, evidenceIds: citation === "NONE" ? [] : [citation] } };
}

export function measurementAgreement(actual: CircuitObservation, expected: CircuitObservation) {
  const endpoints = (actual.probeA === expected.probeA && actual.probeB === expected.probeB)
    || (actual.probeB === expected.probeA && actual.probeA === expected.probeB);
  return { endpoints, meter: actual.meter === expected.meter, load: actual.load === expected.load,
    comparison: actual.comparison === expected.comparison, question: actual.question === expected.question };
}

export function generationSchema(key: string | null) {
  return z.toJSONSchema(proposalSchema(key), { target: "draft-7" });
}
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
