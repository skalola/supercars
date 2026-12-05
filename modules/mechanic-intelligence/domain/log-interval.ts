import { readTimestampSequence, type LogIntervals } from "./timestamp-sequence";
import { logTimePattern, logTimeUnit, readLogTime } from "./sampling-window";
import type { ConsumerGuidance } from "./consumer-guidance";
import type { MeasurementObservation } from "./measurement-observations";

type LogChannel = "rpm" | "throttlePosition" | "throttleCommand";
export type LogFact =
  | ({ source: "rowInterval"; channel: LogChannel; reportedHole?: boolean } & LogIntervals)
  | { source: "commandChange"; channel: "throttleCommand"; from: number; to: number; at?: string }
  | { source: "idleTarget"; rpm: number }
  | { source: "loggerSetting"; periodSeconds: number };

function logPatterns(channel: string) {
  const rows = String.raw`(?:(?:the|my|our|two) )?(?:(?:saved|logged|exported|consecutive|adjacent|two) )*${channel} (?:rows|timestamps|sample times|samples|entries|readings)`;
  const logName = String.raw`(?:the |my |our )?${channel} (?:log|trace|capture|export)`;
  const subject = String.raw`${logName} (?:has|had|shows) `;
  const hole = "(?:hole|gap|dropout|empty stretch)";
  // Only explicit missing-data language makes two endpoints a coverage gap.
  const endpoints = String.raw`(?:between (${logTimePattern}|\d+(?:\.\d+)?) and (${logTimePattern})|from (${logTimePattern}|\d+(?:\.\d+)?) (?:to|until) (${logTimePattern}))`;
  return {
    stated: new RegExp(String.raw`^${rows} (?:are|were|appear) (?:spaced )?(.+?) apart$`, "i"),
    stamps: new RegExp(String.raw`^(?:${rows} (?:are|were|occurred|appear)(?: at)? |(?:${rows}|${logName})(?: goes| shows| reads| lists|:)\s*)(.+)$`, "i"),
    labeled: new RegExp(String.raw`^${rows}\s*(?:\((${logTimeUnit})\)|in (${logTimeUnit})):\s*(.+)$`, "i"),
    hole: new RegExp(String.raw`^(?:(?:there(?: is| was|['’]s)|I (?:see|saw|have)) (?:a |an )?(${logTimePattern}) ${hole} in ${logName}|${subject}(?:a |an )?(${logTimePattern}) ${hole})$`, "i"),
    endpoints: new RegExp(String.raw`^${logName} (?:(?:has|had|shows) (?:(?:a |an )?${hole}|no (?:samples|rows|readings))|(?:is|was) (?:blank|empty|missing)) ${endpoints}$`, "i"),
  };
}
const commandName = "(?:(?:commanded|requested|target) throttle(?: (?:angle|position))?|throttle (?:command|request|target))";
const channels = [
  { channel: "rpm", unit: "rpm", patterns: logPatterns("(?:rpm|engine[- ]speed)") },
  { channel: "throttleCommand", unit: "%", patterns: logPatterns(commandName) },
  { channel: "throttlePosition", unit: "%", patterns: logPatterns("(?:tps|throttle[- ]position sensor|(?:actual|measured) throttle[- ]position|throttle[- ]position feedback)") },
] as const;
const commandStep = new RegExp(String.raw`^(?:the |my |our )?${commandName} (?:goes|went|steps?|stepped|changes?|changed|jumps?|jumped|moves?|moved) from (\d+(?:\.\d+)?)\s*% to (\d+(?:\.\d+)?)\s*%(?: at (${logTimePattern}))?$`, "i");
const idleTarget = /^(?:the )?(?:idle target|target idle(?: speed)?) (?:stayed at|was held at|remained at) (\d+(?:\.\d+)?)\s*rpm$/i;

export function readLogFact(statement: string): LogFact | undefined {
  const step = commandStep.exec(statement);
  if (step) {
    const from = Number(step[1]), to = Number(step[2]);
    if (from <= 100 && to <= 100 && from !== to) return { source: "commandChange", channel: "throttleCommand", from, to, at: step[3] };
    return;
  }
  const target = idleTarget.exec(statement);
  if (target && Number.isFinite(Number(target[1])) && Number(target[1]) > 0) return { source: "idleTarget", rpm: Number(target[1]) };
  for (const { channel, unit, patterns } of channels) {
    const endpoints = patterns.endpoints.exec(statement);
    if (endpoints) {
      const [start, end] = endpoints[1] ? endpoints.slice(1, 3) : endpoints.slice(3);
      const endUnit = new RegExp(`(${logTimeUnit})$`, "i").exec(end)?.[1];
      const first = /^\d+(?:\.\d+)?$/.test(start) ? `${start} ${endUnit}` : start;
      const interval = readTimestampSequence(`${first} and ${end}`);
      if (interval) return { source: "rowInterval", channel, ...interval, reportedHole: true };
      return;
    }
    const hole = patterns.hole.exec(statement);
    const gap = patterns.stated.exec(statement)?.[1] ?? hole?.[1] ?? hole?.[2];
    if (gap) {
      const time = readLogTime(gap);
      if (time && time.seconds > 0) return { source: "rowInterval", channel, gaps: [time.seconds], reportedHole: Boolean(hole) };
      return;
    }
    const labeled = patterns.labeled.exec(statement);
    const text = labeled?.[3] ?? patterns.stamps.exec(statement)?.[1];
    const intervals = text && readTimestampSequence(text, labeled?.[1] ?? labeled?.[2], unit);
    if (intervals) return { source: "rowInterval", channel, ...intervals };
  }
}

export function asksAboutSpeedTiming(question: string) {
  const speed = /\b(?:recover\w*|come back up|return\w*|engine speed|idle|rpm)\b/i.test(question)
    || /^(?:is (?:it|that) (?:taking too long|too slow)|how long did (?:it|that) take)\??$/i.test(question);
  return speed && /\b(?:too long|too slow|how long|how fast|how quickly|response time|recovery time|slow to recover)\b/i.test(question);
}

function secondsText(seconds: number) {
  const rounded = Number(seconds.toPrecision(6));
  return `${rounded} ${rounded === 1 ? "second" : "seconds"}`;
}

type TimedRows = Extract<LogFact, { source: "rowInterval" }>;

function describeThrottleTrace(row: TimedRows) {
  const label = row.channel === "throttlePosition" ? "measured throttle position" : "commanded throttle position";
  if (row.reportedHole) return `The gap in ${label} lasted ${secondsText(row.gaps[0])}. The channel has no readings inside that interval.`;
  const spacing = row.gaps.map(secondsText).join(", ");
  const values = row.values?.map(value => value === null ? "missing" : `${value}%`).join(", ");
  const timing = row.gaps.length === 1 ? `The ${label} readings are ${spacing} apart.` : `The intervals between ${label} readings are ${spacing}.`;
  return timing + (values ? ` The recorded values in order are ${values}.` : "");
}

function throttleComparison(evidence: MeasurementObservation[], question: string): ConsumerGuidance | undefined {
  if (!/\b(?:lag\w*|delay\w*|late|response|respond\w*|latency|mov\w*|stuck|stick\w*|follow\w*|how long|timing|gap|missing|blank)\b/i.test(question)) return;
  if (evidence.length !== 2) return;
  const command = evidence.find((item): item is TimedRows | Extract<LogFact, { source: "commandChange" }> =>
    item.source === "commandChange" || (item.source === "rowInterval" && item.channel === "throttleCommand"));
  const feedback = evidence.find((item): item is TimedRows => item.source === "rowInterval" && item.channel === "throttlePosition");
  if (!command || !feedback) return;
  let request: string;
  if (command.source === "commandChange") {
    request = `The requested throttle position changed from ${command.from}% to ${command.to}%${command.at ? ` at ${command.at} on the command clock` : ""}.`;
  } else {
    request = describeThrottleTrace(command);
  }
  const conclusion = /\b(?:smooth\w*|stick\w*|stuck)\b/i.test(question)
    ? "The throttle’s motion between feedback readings is unknown."
    : "These observations alone cannot establish a response delay.";
  return { urgency: "UNDETERMINED", title: "Compare throttle command with measured position",
    detail: `${request} ${describeThrottleTrace(feedback)} ${conclusion}`,
    nextChecks: ["Align the command transition and the first measured response on a common clock from the same sweep. Check whether the feedback trace covers that transition."], sources: [] };
}

export function logIntervalGuidance(evidence: MeasurementObservation[], question: string): ConsumerGuidance | undefined {
  const paired = throttleComparison(evidence, question);
  if (paired) return paired;
  // Command-only logs cannot establish feedback or engine speed.
  if (evidence.some(item => item.source === "commandChange" || (item.source === "rowInterval" && item.channel === "throttleCommand"))) return;
  const row = evidence.find(item => item.source === "rowInterval");
  if (!row) return;
  const throttle = row.channel === "throttlePosition";
  const label = throttle ? "throttle-position sensor" : "RPM";
  const lostSamples = /\b(?:missing|dropped|lost) samples?\b|\b(?:drop(?:ped)?|lose|lost|miss(?:ed)?) (?:\w+ )?samples?\b/i.test(question);
  const spacingQuestion = lostSamples || /\b(?:evenly spaced|spacing|sampling intervals?|time the recovery)\b/i.test(question);
  const engineEvent = /\b(?:stumbl\w*|stall\w*|hesitation|misfir\w*|dip|cut out)\b/i.test(question);
  const throttleEvent = /\b(?:stick\w*|stuck|mov\w*|position|angle|closed|open|respond\w*|delay\w*|lag\w*)\b/i.test(question);
  if (!spacingQuestion && !(throttle ? throttleEvent : asksAboutSpeedTiming(question) || (row.reportedHole && (engineEvent || /\brecovery\b/i.test(question))))) return;
  if (evidence.every(item => item.source === "rowInterval") && evidence.some(item => item.channel !== row.channel)) {
    return { urgency: "UNDETERMINED", title: "Compare each channel on its own clock",
      detail: "RPM and throttle-position samples describe different signals. Calculate spacing within each trace separately.",
      nextChecks: ["To compare their timing, identify a common clock and the same event in both traces."], sources: [] };
  }
  // Each input occupies one role. Extra channels, conflicting settings, or a
  // second pair of timestamps require disambiguation before combining them.
  const setting = evidence.find(item => item.source === "loggerSetting");
  const target = evidence.find(item => item.source === "idleTarget");
  const dip = evidence.find(item => item.source === "reported");
  if (evidence.length !== [row, setting, target, dip].filter(Boolean).length) return;
  if (throttle && (target || dip)) return;
  const gap = secondsText(row.gaps[0]);
  const detail: string[] = [];
  if (setting) detail.push(`The logger setting calls for one sample every ${secondsText(setting.periodSeconds)}.`);
  if (row.reportedHole) {
    detail.push(`The reported gap in the ${label} trace is ${gap}. ${throttle ? "Throttle position" : "Engine behavior"} inside that gap is unknown. Its length alone cannot establish symptom duration or the number of lost samples.`);
  } else if (row.gaps.length === 1) {
    detail.push(`The reported gap between the saved ${label} rows is ${gap}.`);
  } else {
    const uniform = row.gaps.every(value => value === row.gaps[0]);
    detail.push(`The consecutive gaps are ${row.gaps.map(secondsText).join(", ")}. The reported timestamps are ${uniform ? "evenly" : "unevenly"} spaced.`);
  }
  if (setting && row.gaps.length === 1 && !row.reportedHole) {
    const configured = Number(setting.periodSeconds.toPrecision(6));
    const observed = Number(row.gaps[0].toPrecision(6));
    if (observed !== configured) detail.push(`These rows are ${observed > configured ? "farther apart" : "closer together"} than the configured interval.`);
  }
  if (lostSamples && !row.reportedHole) detail.push("The timestamps alone cannot establish how many samples were lost.");
  if (throttle) {
    if (row.values) detail.push(`The sensor readings in order are ${row.values.map(value => value === null ? "missing" : `${value}%`).join(", ")}.`);
    if (throttleEvent) detail.push("These samples alone cannot establish sticking or the path of the throttle between readings.");
    return { urgency: "UNDETERMINED", title: "Timing of the throttle-position sensor samples", detail: detail.join(" "),
      nextChecks: throttleEvent ? ["Compare commanded throttle position with measured feedback on the same clock during the same sweep."] : undefined, sources: [] };
  }
  if (engineEvent && !row.reportedHole && lostSamples) {
    detail.push("Sample timing alone cannot establish that the engine cut out.");
    return { urgency: "UNDETERMINED", title: "Spacing of the saved RPM samples", detail: detail.join(" "),
      nextChecks: ["Check actual engine speed through the interval against an independent recording of the same event."], sources: [] };
  }
  if (spacingQuestion && !engineEvent && !/\brecover\w*\b/i.test(question)) {
    return { urgency: "UNDETERMINED", title: "Spacing of the saved RPM samples", detail: detail.join(" "), sources: [] };
  }
  let check = "Share the timestamps, target RPM and actual RPM from the dip through the return to target.";
  if (row.reportedHole) check = "Compare the timestamps, actual RPM and target RPM on both sides of the gap. A separate measurement during the gap would help establish what the engine did.";
  if (row.values) {
    const speeds = row.values;
    if (speeds.length === 2 && speeds.every(value => value !== null)) detail.push(`Engine speed went from ${speeds[0]} to ${speeds[1]} rpm between those rows.`);
    else detail.push(`In timestamp order the RPM readings are ${speeds.map(value => value ?? "missing").join(", ")}.`);
    const firstLow = target ? speeds.findIndex(value => value !== null && value < target.rpm) : -1;
    const atTarget = target && firstLow >= 0 ? speeds.indexOf(target.rpm, firstLow + 1) : -1;
    const low = target && atTarget > 0 ? speeds.slice(firstLow, atTarget).findLastIndex(value => value !== null && value < target.rpm) + firstLow : -1;
    if (target && atTarget > 0 && low >= 0) {
      const bound = row.gaps.slice(low, atTarget).reduce((total, value) => total + value, 0);
      const reference = speeds.length === 2 ? "first reading" : "last observed low reading";
      detail.push(`The ${speeds.length === 2 ? "second reading" : "recorded speed"} reached the held ${target.rpm} rpm target. From the ${reference} the return took at most ${secondsText(bound)}. The dip may have started earlier.`);
      check = "Use the onset timestamp to measure total recovery time and later rows to check that idle stayed at target.";
    } else {
      if (target) detail.push(`The reported target was ${target.rpm} rpm.`);
      check = target ? "Locate the onset of the dip and the first return to the held target in the timestamped RPM trace."
        : "What was the target RPM during these readings, and which timestamps mark the dip and the return?";
    }
  } else if (!row.reportedHole) {
    detail.push("Row spacing alone cannot tell when engine speed recovered.");
    if (target) check = `Share timestamped actual RPM around the dip and the return to the held ${target.rpm} rpm target.`;
  }
  return { urgency: "UNDETERMINED", title: row.reportedHole ? "Gap in the recorded RPM trace" : "Use the saved RPM rows to time recovery", detail: detail.join(" "), nextChecks: [check], sources: [] };
}
