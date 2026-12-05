// Internal reasoning over a single reported actuator event. Indices refer to whole inquiry segments.
import { z } from "zod";
import { measurementQuestionStart, splitMeasurementInquiry } from "./measurement-report";

export const actuatorFacts = z.enum(["TARGET", "DRIVE", "SENSOR", "MIRROR", "UNKNOWN_LINEAGE", "PHYSICAL",
  "SINGLE_INSTANT", "SAME_EVENT_AGREES", "SAME_EVENT_DISAGREES", "AUTOMATIC", "LOAD_CHANGED", "TARGET_HELD", "EFFORT_CHANGED", "RETURNED_TO_TARGET"]);
export const actuatorProposal = z.strictObject({
  question: z.enum(["POSITION", "TIMING", "EFFORT", "FACTORY_LIMIT", "UNCLEAR"]),
  observations: z.array(z.strictObject({ fact: actuatorFacts, segment: z.number().int().positive() })).max(18),
});
type Proposal = z.infer<typeof actuatorProposal>;

export const actuatorActions = z.enum(["REQUEST_RESPONSE", "INDEPENDENT_REFERENCE", "CAPTURE_TIME_TRACE", "IDENTIFY_SOURCES",
  "RECONCILE_FEEDBACK", "RESPONSE_CORROBORATED", "CONSISTENT_WITH_COMPENSATION", "NEED_SERVICE_INFORMATION", "CLARIFY_EVENT"]);
const advice: Record<z.infer<typeof actuatorActions>, string> = {
  REQUEST_RESPONSE: "The report establishes the request or drive signal. Obtain the actuator’s measured response during the same event.",
  INDEPENDENT_REFERENCE: "Compare the reported position with an independent observation of the actuator itself during that event. Another display of the same signal adds no independent measurement.",
  CAPTURE_TIME_TRACE: "Compare the request and measured response on a common time trace over the applicable test interval. One instant cannot establish the subsequent movement.",
  IDENTIFY_SOURCES: "Trace each displayed reading to its source before treating their agreement as corroboration.",
  RECONCILE_FEEDBACK: "The reported physical observation and sensor disagree for this event. Verify their references and the sensor-to-actuator relationship before assigning a component fault.",
  RESPONSE_CORROBORATED: "The independent observation supports the reported actuator position during this event. This comparison establishes neither full operating range nor calibration.",
  CONSISTENT_WITH_COMPENSATION: "The reported change in control effort is consistent with the load change and recovery to target. This event alone does not establish remaining capacity.",
  NEED_SERVICE_INFORMATION: "An exact factory limit requires the applicable vehicle configuration and service procedure.",
  CLARIFY_EVENT: "Identify the actuator, the signal source and what was observed during the same event before interpreting the result.",
};

export function actuatorSegments(inquiry: string) {
  return splitMeasurementInquiry(inquiry).map((segment, i) => {
    const text = segment.replace(/^[:,-]\s*/, "");
    return { id: i + 1, text, question: text.endsWith("?") || measurementQuestionStart.test(text) };
  });
}

function chooseAction(question: Proposal["question"], facts: ReadonlySet<z.infer<typeof actuatorFacts>>): z.infer<typeof actuatorActions> {
  if (question === "FACTORY_LIMIT") return "NEED_SERVICE_INFORMATION";
  if (question === "UNCLEAR") return "CLARIFY_EVENT";
  const observed = facts.has("PHYSICAL");
  if (observed && facts.has("SENSOR") && facts.has("SAME_EVENT_DISAGREES")) return "RECONCILE_FEEDBACK";
  if (question === "EFFORT") {
    if (observed && facts.has("AUTOMATIC") && facts.has("LOAD_CHANGED") && facts.has("TARGET_HELD") &&
      facts.has("EFFORT_CHANGED") && facts.has("RETURNED_TO_TARGET")) return "CONSISTENT_WITH_COMPENSATION";
    return "CLARIFY_EVENT";
  }
  if (question === "TIMING" && facts.has("SINGLE_INSTANT") && (observed || facts.has("SENSOR"))) return "CAPTURE_TIME_TRACE";
  if (question === "POSITION" && observed && facts.has("SENSOR") && facts.has("SAME_EVENT_AGREES")) return "RESPONSE_CORROBORATED";
  if (facts.has("UNKNOWN_LINEAGE")) return "IDENTIFY_SOURCES";
  if (facts.has("MIRROR") || facts.has("SENSOR") && !observed) return "INDEPENDENT_REFERENCE";
  if (!observed && (facts.has("TARGET") || facts.has("DRIVE"))) return "REQUEST_RESPONSE";
  return "CLARIFY_EVENT";
}

export function planActuatorCheck(question: Proposal["question"], facts: ReadonlySet<z.infer<typeof actuatorFacts>>) {
  const decision = chooseAction(question, facts);
  return { decision, explanation: advice[decision] };
}

export function assessActuatorProvenance(inquiry: string, input: unknown) {
  const parsed = actuatorProposal.safeParse(input);
  const fallback = { decision: "CLARIFY_EVENT" as const, explanation: advice.CLARIFY_EVENT, accepted: false, observations: [] };
  if (!parsed.success) return fallback;
  const segments = actuatorSegments(inquiry);
  const observations = [];
  for (const item of parsed.data.observations) {
    const source = segments[item.segment - 1];
    if (!source || source.question) return fallback;
    // Fail closed on a proposed, absent or hypothetical measurement. These cues can also
    // reject valid mixed clauses; the pilot retains that loss in its end-to-end score.
    if (/\b(?:if|suppose|might|could|would|will|later|never|no|nobody|without|not|haven't|didn't)\b/i.test(source.text) &&
      item.fact !== "UNKNOWN_LINEAGE") return fallback;
    observations.push({ ...item, text: source.text });
  }
  const facts = new Set(observations.map(o => o.fact));
  if (facts.has("SAME_EVENT_AGREES") && facts.has("SAME_EVENT_DISAGREES")) return fallback;
  // Bind a claimed comparison or recovery to the physical observation it describes.
  const otherEvent = /\b(?:yesterday|earlier|(?:different|previous|prior) (?:test|event|run|vehicle))\b/i;
  for (const o of observations) {
    if (["SAME_EVENT_AGREES", "SAME_EVENT_DISAGREES", "RETURNED_TO_TARGET"].includes(o.fact) &&
      !observations.some(p => p.fact === "PHYSICAL" && p.segment === o.segment)) return fallback;
    if (o.fact === "PHYSICAL" && !/\b(?:(?:direct(?:ly)?|physical(?:ly)?|visual(?:ly)?|independent(?:ly)?)(?:[ -]+[\w-]+){0,3}[ -]+(?:observ\w*|measur\w*|inspect\w*|watch\w*)|observed by eye|measured by hand)\b/i.test(o.text)) return fallback;
    if (o.fact === "PHYSICAL" && /\b(?:scanner|scan tool|pid|screen|display|tablet|dashboard)\b/i.test(o.text) &&
      !/\b(?:by (?:hand|eye)|tape measure|visual observation of|saw the|witness marks?)\b/i.test(o.text)) return fallback;
    if (o.fact.startsWith("SAME_EVENT_") && (!/\b(?:same (?:event|instant|sweep|capture|time)|simultaneous(?:ly)?|throughout (?:the|that) sweep)\b/i.test(o.text)
      || !/\b(?:sensor|feedback|reported (?:travel|movement|position|angle|height))\b/i.test(o.text)
      || observations.some(p => (p.fact === "SENSOR" || p.fact === "PHYSICAL") && otherEvent.test(p.text)))) return fallback;
    if (o.fact === "SAME_EVENT_AGREES" && !/\b(?:agree(?:d|s)?|match(?:ed|es)?|correspond(?:ed|s)?)\b/i.test(o.text)) return fallback;
    if (o.fact === "SAME_EVENT_DISAGREES" && !/\b(?:disagree(?:d|s)?|contradict(?:ed|s|ing)?|mismatch(?:ed)?)\b/i.test(o.text)) return fallback;
  }
  return { ...planActuatorCheck(parsed.data.question, facts), accepted: true, observations };
}
