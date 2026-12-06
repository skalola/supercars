// Sampling metadata describes a logger's clock. Recovery still requires values
// from the measured channel around both the dip and the return to target.
const wordNumbers: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  fifteen: 15, twenty: 20, thirty: 30, sixty: 60,
};
const amount = String.raw`(?:\d+(?:\.\d+)?|${Object.keys(wordNumbers).join("|")})`;
export const logTimeUnit = "(?:milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?)";
const fractions: Record<string, number> = { half: 0.5, quarter: 0.25 };
const durationAmount = `(?:${amount}|half|quarter)`;
export const logTimePattern = String.raw`${durationAmount}(?:\s+(?:a|an)\s+|\s*-?\s*)${logTimeUnit}`;
const timeValue = new RegExp(String.raw`^(${durationAmount})(?:\s+(?:a|an)\s+|\s*-?\s*)(${logTimeUnit})$`, "i");
const perUnit = "(second|sec|s|minute|min)";
const frequency = String.raw`(${amount})\s*(?:hz|hertz|(?:samples?|points?|readings?)\s*(?:per\s+|a\s+|/\s*|every\s+)${perUnit})`;
const spoken = "(once|twice) (?:a|per) (second|minute)";
const every = String.raw`(?:(?:one|1) (?:sample|reading|point) )?every (${logTimePattern})`;
const rateValue = new RegExp(`^${frequency}$`, "i");
const spelledRate = new RegExp(`^${spoken}$`, "i");
const interval = new RegExp(`^${every}$`, "i");

const rate = `(?<rate>${frequency}|${spoken}|${every})`;
const duration = String.raw`(?<duration>${logTimePattern})`;
const log = "(?:log|datalog|data log|trace|recording|capture)";
const verb = "(?:I|we) (?:recorded|logged|captured|sampled)";
const logSubject = String.raw`(?:my|our|the) ${log} (?:has|shows|contains|recorded|sampled)`;
const formats = [
  new RegExp(String.raw`^(?:${verb}|${logSubject})(?: (?:rpm|engine speed))? (?:at )?${rate}(?: for ${duration})?$`, "i"),
  new RegExp(String.raw`^${verb} (?:a |an )?${duration} (?:rpm |engine[- ]speed )?${log} at ${rate}$`, "i"),
  new RegExp(String.raw`^${verb}(?: (?:rpm|engine speed))? for ${duration} at ${rate}$`, "i"),
];

function numeric(text: string) {
  return wordNumbers[text.toLowerCase()] ?? Number(text);
}

export function readLogTime(text: string) {
  const match = timeValue.exec(text);
  if (!match) return;
  const value = fractions[match[1].toLowerCase()] ?? numeric(match[1]);
  const label = /^min/i.test(match[2]) ? "minute" : /^(?:ms|mil)/i.test(match[2]) ? "millisecond" : "second";
  const msPerUnit = label === "minute" ? 60000 : label === "millisecond" ? 1 : 1000;
  const seconds = value * (msPerUnit / 1000);
  const decimal = /^\d/.test(match[1]) ? match[1] : String(value);
  if (Number.isFinite(seconds) && seconds >= 0) return { seconds, decimal, msPerUnit, label: `${match[1].toLowerCase()} ${label}${value === 1 ? "" : "s"}` };
}

export function readSamplePeriodSeconds(text: string) {
  const fixed = interval.exec(text);
  if (fixed) return readLogTime(fixed[1])?.seconds;
  const spoken = spelledRate.exec(text);
  if (spoken) return (spoken[2].toLowerCase() === "minute" ? 60 : 1) / (spoken[1].toLowerCase() === "twice" ? 2 : 1);
  const rate = rateValue.exec(text);
  if (rate) return (/^min/i.test(rate[2] ?? "") ? 60 : 1) / numeric(rate[1]);
}

const logger = "(?:(?:data |scan )?logger|scan tool|recorder|logging rate|sample rate|sampling rate)";
const configured = new RegExp(String.raw`^(?:(?:my|our|the) ${logger} (?:was |is )?(?:set|configured) (?:to|at|for)|(?:I|we) (?:set|configured) (?:my|our|the) ${logger} (?:to|at|for)) ${rate}$`, "i");

const requested = new RegExp(String.raw`^(?:I|we) (?:requested|selected) ${rate} (?:in|on|for) (?:the|my|our) ${logger}$`, "i");
const samplingFormats = [...formats, configured, requested];

export type SampledWindow = { kind: "series" | "setting"; spacing: string; duration?: string; periodSeconds: number };

export function readSamplingWindow(statement: string): SampledWindow | undefined {
  for (const format of samplingFormats) {
    const fields = format.exec(statement)?.groups;
    if (!fields) continue;
    const duration = fields.duration && readLogTime(fields.duration);
    if (fields.duration && (!duration || duration.seconds === 0)) continue;
    const seconds = readSamplePeriodSeconds(fields.rate);
    if (seconds !== undefined && Number.isFinite(seconds) && seconds > 0) {
      return { kind: format === configured || format === requested ? "setting" : "series", spacing: fields.rate.replace(/hz/i, "Hz"), duration: duration ? duration.label : undefined, periodSeconds: seconds };
    }
  }
}
