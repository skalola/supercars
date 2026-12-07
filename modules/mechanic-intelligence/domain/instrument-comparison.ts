// A comparison of instruments only tests agreement when both observe the
// same physical state. Agreement alone cannot establish absolute accuracy.
export function assessInstrumentComparison(report: string, question: string) {
  if (!/\b(?:meters?|gauges?|readouts?|displays?|instruments?|probes?)\b/i.test(report + " " + question)) return;
  const identifying = /\b(?:does|can|is|which|was|are|should)\b/i.test(question);
  if (!identifying) return;
  const unitUnknown = /\b(?:without|missing|no|unknown|unreadable) (?:a |the |its )?units?\b|\b(?:cannot|can't) (?:read|identify) (?:its |the )?units?\b/i.test(report);
  if (unitUnknown && /\b(?:mean|prove|establish|indicate|tell|trust)\b/i.test(question)) {
    return {title:"Identify the measurement first",
      detail:"Confirm the instrument function, displayed unit and measurement setup. For current, verify which conductor or circuit path was measured. Compare the identified reading with the applicable reference under the same operating conditions."};
  }
  if (!/\b(?:wrong|trust|accurate|accuracy|correct|reliable|faulty|calibrat\w*)\b/i.test(question)) return;
  if (!/\b(?:measured|readings?|recorded|registered|showed)\b/i.test(report)) return;
  const different = /\b(?:different|another|separate) (?:connectors?|locations?|ports?|times?|points?|references?|conditions?)\b/i.test(report);
  const sameLocation = /\bsame (?:port|point|connector|location)\b/i.test(report);
  const simultaneous = /\bsame (?:instant|time)|\bsimultaneously\b/i.test(report);
  if (!different && !(sameLocation && simultaneous)) return;
  if (different) return {title:"The readings do not isolate instrument error",
    detail:"Repeat the comparison at the same measurement location, time, operating condition and reference. A real difference between test points can also explain the observations."};
  return {title:"Check both instruments against an independent reference",
    detail:"Neither the higher nor the lower reading establishes accuracy. Verify the units, reference and stated uncertainty for each instrument. Compare both against a calibrated reference at the same operating point before relying on either."};
}
