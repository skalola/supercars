import { canonicalUnit } from "./engineering-units";

// Classify the request clause only. Measurements and component names in the report
// are inputs and cannot determine what quantity the user wants returned.
export function requestedElectricalUnit(question: string) {
  const subject = /^(?:what(?:['’]s| is)?|how much|calculate|compute|find|give me)\s+(?:(?:its|the|this|that|load|input|electrical|operating|total)\s+)*(power|wattage|resistance|current|voltage)(?=\s|[?.!]|$)/i.exec(question)?.[1]?.toLowerCase();
  if (!subject || /\b(?:factor|rating|setting|limit|specification|power supply|power steering|power train|power window|current sensor|voltage regulator)\b/i.test(question)) return;
  return subject === "power" || subject === "wattage" ? "W" : subject === "current" ? "A" : subject === "resistance" ? "ohm" : "V";
}

export function asksForDiagnosticInterpretation(question: string) {
  // “What force does this imply?” asks for a quantity. “What does this
  // force imply?” asks for an interpretation. Keep the grammatical target.
  if (/\bwhat (?:net |fluid |electrical |linear |angular |hydraulic |output |input )*(?:force|power|torque|speed|pressure|current|voltage) (?:does|do|would|will)\b/i.test(question)
    && !/\b(?:fault|failure|cause|diagnos\w*|safe|replace)\b/i.test(question)) return false;
  return /\b(?:interpret|evidence (?:of|for)|establish|prove|conclude|diagnos(?:is|tic direction)|(?:pattern|that|this|it|these readings) (?:suggest|indicate|mean|prove)|what (?:do|does) .+ (?:suggest|indicate|mean)|what should (?:i|we|the shop) check|which cause|what could cause)\b/i.test(question)
    && !/\b(?:calculate|quantify|how (?:much|many)|by how much|what (?:is|was) the difference)\b/i.test(question);
}

// A reporting field can specify its required unit in the sentence before the
// question. Only accept an unambiguous field request followed by a recording
// question. A gauge label, negation or request for a diagnosis supplies no target.
export function reportingFieldUnit(previous: string, question: string) {
  if (!/^\s*(?:what|which (?:number|value))\s+(?:should|do|would) (?:i|we) (?:write|record|enter|report|put)\b/i.test(question))
    return;
  const field = /^\s*(?:(?:the|our|my|this) )?(?:report|job card|form|worksheet|log|field|display)\s+(?:wants|requires|expects|asks for)\s+(?:the (?:value|reading) in )?([^\s,.!?;]+)(?:\s+for (?:this|that|the same) (?:reading|entry|field|measurement))?[.!]?$/iu.exec(previous);
  return field ? canonicalUnit(field[1]) ?? undefined : undefined;
}
