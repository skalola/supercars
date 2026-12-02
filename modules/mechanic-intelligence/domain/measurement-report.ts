export function latestMeasurementReport(
  initial: string,
  followUp: string | undefined,
  hasMeasurement: (report: string) => boolean,
) {
  if (!followUp) return initial;
  const revisions = [...followUp.matchAll(/(?:^|[.!?;])\s*(?:correction\b|I meant\b|actually\b|(?:retest|new test):|I (?:retested|measured again)\b)/gi)];
  const latest = revisions.at(-1);
  const revisedReport = latest ? followUp.slice(latest.index + latest[0].length) : undefined;
  return revisedReport && hasMeasurement(revisedReport) ? revisedReport : `${initial}. ${followUp}`;
}
