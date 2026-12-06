// Classify the request clause only. Measurements and component names in the report
// are inputs and cannot determine what quantity the user wants returned.
export function requestedElectricalUnit(question: string) {
  const subject = /^(?:what(?:['’]s| is)?|how much|calculate|compute|find|give me)\s+(?:(?:its|the|this|that|load|input|electrical|operating|total)\s+)*(power|wattage|resistance|current|voltage)(?=\s|[?.!]|$)/i.exec(question)?.[1]?.toLowerCase();
  if (!subject || /\b(?:factor|rating|setting|limit|specification|power supply|power steering|power train|power window|current sensor|voltage regulator)\b/i.test(question)) return;
  return subject === "power" || subject === "wattage" ? "W" : subject === "current" ? "A" : subject === "resistance" ? "ohm" : "V";
}

export function asksForDiagnosticInterpretation(question: string) {
  return /\b(?:interpret|evidence (?:of|for)|establish|prove|conclude|diagnos(?:is|tic direction)|(?:pattern|that|this|it|these readings) (?:suggest|indicate|mean|prove)|what (?:do|does) .+ (?:suggest|indicate|mean)|what should (?:i|we|the shop) check|which cause|what could cause)\b/i.test(question)
    && !/\b(?:calculate|quantify|how (?:much|many)|by how much|what (?:is|was) the difference)\b/i.test(question);
}
