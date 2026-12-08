import { compareEvidence, statisticOf } from "./physics/evidence-compatibility";
import { canonicalUnit, units } from "./engineering-units";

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
  const typical = /\b(?:typical(?:ly)?|nominal(?:ly)?)\b/i.test(context);
  const average = /\b(?:mean|average|averaged)\b/i.test(context);
  const rating = /\b(?:fuse|breaker|nameplate)\b/i.test(context) &&
    /\b(?:rated|rating|marking|marked|stamped)\b/i.test(context);
  const limit = /\b(?:permissible|allowable|permitted|design limit)\b/i.test(context);
  if (!average && !typical && !rating && !limit) return;
  if (!limit && /\b(?:peak|maximum|minimum|highest|lowest|waveform|time.series|time.resolved)\b/i.test(context)) return;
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
  return {quantity,statistic,observed:average ? "time average" : typical ? "typical value" : limit ? "permissible limit" : "protective rating",
    required:`a measured ${statistic} or a time-resolved ${quantity} record with adequate sampling over the relevant interval`};
}

export function recordedStatistic(report: string) {
  const clauses = report.trim().split(/[?!;]|\.(?!\d)/).map(s => s.trim()).filter(Boolean);
  const question = clauses.pop() ?? "";
  const goal = /^(?:what|which) (?:was |is )?(?:the )?(peak|maximum|highest|minimum|lowest|mean|average) (current|pressure|temperature|voltage)(?: (?:was |is )?(?:recorded|measured|logged))?$/i.exec(question);
  if (!goal) return;
  const requirement = {dimension:goal[2].toLowerCase(),statistic:statisticOf(goal[1])};
  const readings: string[] = [];
  for (const clause of clauses) {
    if (!/\b(?:recorded|measured|logged)\b/i.test(clause) ||
      /\b(?:allowed|allowable|limit|rating|rated|specified|specification|permitted|expected|not|never|if|should|would|correction|incorrect)\b/i.test(clause)) continue;
    for (const match of clause.matchAll(/\b(peak|maximum|highest|minimum|lowest|mean|average)\s+(?:(?:current|pressure|temperature|voltage)\s+)?(?:(?:of|was|at|is)\s+)?([-+]?\d+(?:\.\d+)?)\s*([a-zA-Z°µΩ]+)(?![\w/²³])/gi)) {
      const unit = canonicalUnit(match[3]);
      if (unit && compareEvidence(requirement,{dimension:units[unit],role:"MEASUREMENT",statistic:statisticOf(match[1])}).outcome === "SATISFIES") readings.push(match[2]+" "+unit);
    }
  }
  if (readings.length === 1) return {title:"Recorded "+goal[1].toLowerCase()+" "+goal[2].toLowerCase(),detail:"The recorded "+goal[1].toLowerCase()+" "+goal[2].toLowerCase()+" was "+readings[0]+"."};
  if (readings.length > 1) return {title:"Select the applicable measurement",detail:"Several recorded values match that statistic. Identify the component and measurement interval you want."};
}
