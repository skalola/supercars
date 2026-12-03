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
