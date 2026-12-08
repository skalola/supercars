const revisionStart = /(?:^|[.!?;])\s*(correction\b|I meant\b|actually\b|(?:retest|new test):|I (?:retested|measured again)\b)/gi;

export function measurementRevision(report: string) {
  const latest = [...report.matchAll(revisionStart)].at(-1);
  if (!latest) return undefined;
  return {
    mode: /^(?:retest|new test|I (?:retested|measured again))/i.test(latest[1]) ? "RETEST" as const : "CORRECTION" as const,
    text: report.slice(latest.index + latest[0].length),
  };
}

export function latestMeasurementReport(
  initial: string,
  followUp: string | undefined,
  hasMeasurement: (report: string) => boolean,
) {
  if (!followUp) return initial;
  const revisedReport = measurementRevision(followUp)?.text;
  return revisedReport && hasMeasurement(revisedReport) ? revisedReport : `${initial}. ${followUp}`;
}

// Keep questions out of the operands, including requests
// to confirm particular numbers. A trailing question after a report is fine.
export function measurementStatements(text: string) {
  return text.split(/(?<=[?!;])|\.(?=\s|$)|[,;:]?\s+(?=(?:what|how|does|could|should)\b)/)
    .filter(part => !part.trimEnd().endsWith("?")).join(" ");
}

// Multiple-choice alternatives are possible answers, never inspection findings.
export function measurementQuestionStem(text: string) {
  // In "logger A. ... logger B." the letters identify instruments. Preserve
  // those sentences while still removing any answer choices that follow.
  const choices = /(?:^|\s)A[.)]\s+(?=[\s\S]*?\sB[.)]\s)/gi;
  for (const match of text.matchAll(choices)) {
    const stem = text.slice(0, match.index);
    // A period following the unit in "20 A." ends a measurement sentence.
    // Likewise "logger A." names an instrument. Neither starts a choice list.
    if (match[0].includes(".") && /(?:\d|\b(?:logger|recorder|clock|channel|sensor|instrument|scope))\s*$/i.test(stem)) continue;
    // A standalone labeled list can explicitly report measurements, with no question.
    if (!stem.trim() && !text.includes("?") && /\b(?:were|are) (?:both )?(?:measured|recorded|observed)\b/i.test(text)) continue;
    return stem;
  }
  return text;
}

export const measurementQuestionStart = /^(?:can|could|does|will|would|is|are|should|what|why|where|which|how)\b/i;

export function splitMeasurementInquiry(text: string) {
  const stem = measurementQuestionStem(text);
  return (measurementRevision(stem)?.text ?? stem).split(/(?<=[.!?])\s+|[,;]\s+(?=(?:can|could|does|will|would|should|what|where|which|how)\b)/i)
    .map(part => part.trim()).filter(Boolean);
}
