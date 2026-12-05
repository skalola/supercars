// Internal evaluation of explanations for an already resolved service decision.
import { z } from "zod";
import type { ConsumerGuidance } from "../domain/consumer-guidance";
import { pressureActions, type PressureAction } from "../domain/transmission-line-pressure";

const rationales = {
  actualMeasurement: "A controller target describes the requested pressure. A gauge at the specified port establishes what the transmission delivered there.",
  comparisonReference: "A gauge gives a measured value. Interpreting it requires a reference for the same operating point.",
  comparableConditions: "Gear, load and fluid temperature affect line pressure. A comparison requires measurements that refer to the same test conditions.",
  acceptanceLimits: "Agreement with a command and compliance with a service limit answer different questions. The applicable gauge limits establish acceptability.",
  localAcceptance: "Meeting the supplied limits establishes pressure at the tested operating point. A complaint in another gear or load needs evidence from that condition.",
  localDeviation: "A reading outside the supplied limits warrants checking the test setup and confirming the deviation before attributing it to a component.",
  flowEvidence: "The pressure gauge measures pressure at its port. Delivery volume at the affected load requires its own evidence.",
} as const;

const reasonsForAction = {
  REQUEST_PHYSICAL_GAUGE: "actualMeasurement",
  REQUEST_TARGET_OR_RANGE: "comparisonReference",
  MATCH_OPERATING_POINT: "comparableConditions",
  REQUEST_SERVICE_RANGE: "acceptanceLimits",
  RANGE_MET_AT_TEST_POINT: "localAcceptance",
  VERIFY_HYDRAULIC_CONTROL: "localDeviation",
  VERIFY_DELIVERY_AT_LOAD: "flowEvidence",
} satisfies Record<PressureAction, keyof typeof rationales>;

export const pressureRationales = Object.freeze(rationales);
export const pressureExplanationPlan = z.strictObject({ rationale: z.enum(Object.values(reasonsForAction)) });
const actionSchema = z.enum(pressureActions);

export function explainVerifiedPressure(verified: ConsumerGuidance, candidate: unknown) {
  const plan = pressureExplanationPlan.safeParse(candidate);
  const action = actionSchema.safeParse(verified.nextTest);
  if (verified.urgency !== "UNDETERMINED" || !verified.pressureReadings || !action.success ||
      !plan.success || plan.data.rationale !== reasonsForAction[action.data]) {
    return { guidance: verified, accepted: false };
  }
  const detail = verified.detail + " " + pressureRationales[plan.data.rationale];
  return { guidance: { ...verified, detail }, accepted: true };
}
