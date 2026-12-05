import { readTimestampSequence, type LogIntervals } from "./timestamp-sequence";
import { logTimePattern, logTimeUnit, readLogTime } from "./sampling-window";
import type { ConsumerGuidance } from "./consumer-guidance";
import type { MeasurementObservation } from "./measurement-observations";

export type RpmLogFact =
  | ({ source: "rowInterval"; reportedHole?: boolean } & LogIntervals)
  | { source: "idleTarget"; rpm: number }
  | { source: "loggerSetting"; periodSeconds: number };

const channel = "(?:rpm|engine[- ]speed)";
const rows = String.raw`(?:(?:the|my|our|two) )?(?:(?:saved|logged|exported|consecutive|adjacent|two) )*${channel} (?:rows|timestamps|samples|entries|readings)`;
const statedGap = new RegExp(String.raw`^${rows} (?:are|were|appear) (?:spaced )?(.+?) apart$`, "i");
const logName = String.raw`(?:the |my |our )?${channel} (?:log|trace|capture)`;
const stamps = new RegExp(String.raw`^(?:${rows} (?:are|were|occurred|appear)(?: at)? |(?:${rows}|${logName})(?: goes| shows| reads| lists|:)\s*)(.+)$`, "i");
const labeledTimes = new RegExp(String.raw`^${rows}\s*(?:\((${logTimeUnit})\)|in (${logTimeUnit})):\s*(.+)$`, "i");
const missingSpan = new RegExp(String.raw`^(?:(?:there(?: is| was|['’]s)|I (?:see|saw|have)) (?:a |an )?(${logTimePattern}) (?:hole|gap|dropout) in ${logName}|${logName} (?:has|had|shows) (?:a |an )?(${logTimePattern}) (?:hole|gap|dropout))$`, "i");
const idleTarget = /^(?:the )?(?:idle target|target idle(?: speed)?) (?:stayed at|was held at|remained at) (\d+(?:\.\d+)?)\s*rpm$/i;

export function readRpmLogFact(statement: string): RpmLogFact | undefined {
  const target = idleTarget.exec(statement);
  if (target && Number.isFinite(Number(target[1])) && Number(target[1]) > 0) return { source: "idleTarget", rpm: Number(target[1]) };
  const hole = missingSpan.exec(statement);
  const gap = statedGap.exec(statement)?.[1] ?? hole?.[1] ?? hole?.[2];
  if (gap) {
    const time = readLogTime(gap);
    if (time && time.seconds > 0) return { source: "rowInterval", gaps: [time.seconds], reportedHole: Boolean(hole) };
    return;
  }
  const labeled = labeledTimes.exec(statement);
  const text = labeled?.[3] ?? stamps.exec(statement)?.[1];
  const intervals = text && readTimestampSequence(text, labeled?.[1] ?? labeled?.[2]);
  if (intervals) return { source: "rowInterval", ...intervals };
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

export function rpmIntervalGuidance(evidence: MeasurementObservation[], question: string): ConsumerGuidance | undefined {
  const row = evidence.find(item => item.source === "rowInterval");
  if (!row) return;
  const spacingQuestion = /\b(?:evenly spaced|spacing|sampling intervals?|missing samples?|dropped samples?|time the recovery)\b/i.test(question);
  const symptomQuestion = row.reportedHole && /\b(?:stumble|stall|hesitation|misfire|recovery|dip)\b/i.test(question);
  if (!asksAboutSpeedTiming(question) && !spacingQuestion && !symptomQuestion) return;
  // Each input occupies one role. Extra channels, conflicting settings, or a
  // second pair of timestamps require disambiguation before combining them.
  const setting = evidence.find(item => item.source === "loggerSetting");
  const target = evidence.find(item => item.source === "idleTarget");
  const dip = evidence.find(item => item.source === "reported");
  if (evidence.length !== [row, setting, target, dip].filter(Boolean).length) return;
  const gap = secondsText(row.gaps[0]);
  const detail: string[] = [];
  if (setting) detail.push(`The logger setting calls for one sample every ${secondsText(setting.periodSeconds)}.`);
  if (row.reportedHole) {
    detail.push(`The reported gap in the RPM trace is ${gap}. Engine behavior inside that gap is unknown. Its length alone cannot establish symptom duration or the number of lost samples.`);
  } else if (row.gaps.length === 1) {
    detail.push(`The reported gap between the saved RPM rows is ${gap}.`);
  } else {
    const uniform = row.gaps.every(value => value === row.gaps[0]);
    detail.push(`The consecutive gaps are ${row.gaps.map(secondsText).join(", ")}. The reported timestamps are ${uniform ? "evenly" : "unevenly"} spaced.`);
  }
  if (setting && row.gaps.length === 1 && !row.reportedHole) {
    const configured = Number(setting.periodSeconds.toPrecision(6));
    const observed = Number(row.gaps[0].toPrecision(6));
    if (observed !== configured) detail.push(`These rows are ${observed > configured ? "farther apart" : "closer together"} than the configured interval.`);
  }
  if (spacingQuestion && !/\b(?:recover\w*|stumble|stall|hesitation|misfire|dip|cut out)\b/i.test(question)) {
    if (/\b(?:missing|dropped) samples?\b/i.test(question) && !row.reportedHole) detail.push("The timestamps alone cannot establish how many samples were lost.");
    return { urgency: "UNDETERMINED", title: "Spacing of the saved RPM samples", detail: detail.join(" "), sources: [] };
  }
  let check = "Share the timestamps, target RPM and actual RPM from the dip through the return to target.";
  if (row.reportedHole) check = "Compare the timestamps, actual RPM and target RPM on both sides of the gap. A separate measurement during the gap would help establish what the engine did.";
  if (row.speeds) {
    const speeds = row.speeds;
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
  return { urgency: "UNDETERMINED", title: "Use the saved RPM rows to time recovery", detail: detail.join(" "), nextChecks: [check], sources: [] };
}
