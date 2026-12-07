// Match the statistic being requested to the evidence the observation supplies.
// An extremum, a time average and a protective rating describe different things
// even when all three numbers have the same physical dimension.
export function extremumDependency(report: string) {
  const clauses = report.trim().split(/[?!;]|\.(?!\d)/).map(s => s.trim()).filter(Boolean);
  const question = clauses.at(-1) ?? "";
  if (!/\b(?:peak|maximum|minimum|highest|lowest|never exceeded)\b/i.test(question) ||
      !/\b(?:can|does|is|what|determine|establish|assert|calculate|infer)\b/i.test(question)) return;
  if (/\b(?:permitted|permissible|allowable|specification|rated|rating|design limit)\b/i.test(question)) return;
  const context = clauses.slice(0,-1).join(". ");
  const average = /\b(?:mean|average|averaged)\b/i.test(context);
  const rating = /\b(?:fuse|breaker|nameplate)\b/i.test(context) &&
    /\b(?:rated|rating|marking|marked|stamped)\b/i.test(context);
  if (!average && !rating) return;
  if (/\b(?:peak|maximum|minimum|highest|lowest|waveform|time.series|time.resolved)\b/i.test(context)) return;
  const dimensions = [
    ["current", /\b(?:current|amperes?|amps?)\b|\d\s*[mk]?A\b/i],
    ["voltage", /\b(?:voltage|volts?)\b|\d\s*[mk]?V\b/i],
    ["pressure", /\b(?:pressure|bar|kPa|MPa|psi)\b/i],
    ["temperature", /\btemperature\b|°[CF]/i],
  ] as const;
  const applicable = dimensions.filter(([,pattern]) => pattern.test(report));
  if (applicable.length !== 1 || !applicable[0][1].test(context)) return;
  const quantity = applicable[0][0];
  const minimum = /\b(?:lowest|minimum)\b/i.test(question);
  const statistic = minimum ? "minimum" : "peak";
  return {quantity,statistic,observed:average ? "time average" : "protective rating",
    required:`a measured ${statistic} or a time-resolved ${quantity} record with adequate sampling over the relevant interval`};
}
