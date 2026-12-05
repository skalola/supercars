import { readLogTime } from "./sampling-window";
import type { ConsumerGuidance } from "./consumer-guidance";
import type { MeasurementObservation } from "./measurement-observations";

export type RpmLogFact =
  | { source: "rowInterval"; seconds: number; speeds?: [number, number] }
  | { source: "idleTarget"; rpm: number }
  | { source: "loggerSetting"; periodSeconds: number };

const channel = "(?:rpm|engine[- ]speed)";
const rows = String.raw`(?:(?:the|my|our|two) )?(?:(?:saved|logged|exported|consecutive|adjacent|two) )*${channel} (?:rows|timestamps|samples|entries|readings)`;
const statedGap = new RegExp(String.raw`^${rows} (?:are|were|appear) (?:spaced )?(.+?) apart$`, "i");
const stamps = new RegExp(String.raw`^${rows} (?:are|were|occurred|appear) (?:at )?(.+?) and (?:at )?(.+)$`, "i");
function stampedRpm(text: string) {
  const speedFirst = /^(\d+(?:\.\d+)?)\s*rpm at (.+)$/i.exec(text);
  const timeFirst = !speedFirst && /^(?:at )?(.+?)\s*[:,=]\s*(\d+(?:\.\d+)?)\s*rpm$/i.exec(text);
  if (speedFirst) return { time: speedFirst[2], speed: Number(speedFirst[1]) };
  if (timeFirst) return { time: timeFirst[1], speed: Number(timeFirst[2]) };
}
const idleTarget = /^(?:the )?(?:idle target|target idle(?: speed)?) (?:stayed at|was held at|remained at) (\d+(?:\.\d+)?)\s*rpm$/i;

export function readRpmLogFact(statement: string): RpmLogFact | undefined {
  const target = idleTarget.exec(statement);
  if (target && Number.isFinite(Number(target[1])) && Number(target[1]) > 0) return { source: "idleTarget", rpm: Number(target[1]) };
  const gap = statedGap.exec(statement);
  if (gap) {
    const time = readLogTime(gap[1]);
    if (time && time.seconds > 0) return { source: "rowInterval", seconds: time.seconds };
    return;
  }
  const pair = stamps.exec(statement);
  if (!pair) return;
  const first = stampedRpm(pair[1]), last = stampedRpm(pair[2]);
  if (Boolean(first) !== Boolean(last)) return;
  const start = readLogTime(first?.time ?? pair[1]), end = readLogTime(last?.time ?? pair[2]);
  if (!start || !end || end.seconds <= start.seconds) return;
  const seconds = Number((end.seconds - start.seconds).toPrecision(12));
  if (!first || !last) return { source: "rowInterval", seconds };
  const speeds: [number, number] = [first.speed, last.speed];
  if (speeds.every(Number.isFinite)) return { source: "rowInterval", seconds, speeds };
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
  if (!row || !asksAboutSpeedTiming(question)) return;
  // Each input occupies one role. Extra channels, conflicting settings, or a
  // second pair of timestamps require disambiguation before combining them.
  const setting = evidence.find(item => item.source === "loggerSetting");
  const target = evidence.find(item => item.source === "idleTarget");
  const dip = evidence.find(item => item.source === "reported");
  if (evidence.length !== [row, setting, target, dip].filter(Boolean).length) return;
  const gap = secondsText(row.seconds);
  const detail = [setting && `The logger setting calls for one sample every ${secondsText(setting.periodSeconds)}.`,
    `The reported gap between the saved RPM rows is ${gap}.`];
  if (setting) {
    const configured = Number(setting.periodSeconds.toPrecision(6));
    const observed = Number(row.seconds.toPrecision(6));
    if (observed !== configured) detail.push(`These rows are ${observed > configured ? "farther apart" : "closer together"} than the configured interval.`);
  }
  let check = "Share the timestamps, target RPM and actual RPM from the dip through the return to target.";
  if (row.speeds) {
    const [first, last] = row.speeds;
    detail.push(`Engine speed went from ${first} to ${last} rpm between those rows.`);
    if (target && first < target.rpm && last === target.rpm) {
      detail.push(`The second reading reached the held ${target.rpm} rpm target. From the first reading the return took at most ${gap}. The dip may have started earlier.`);
      check = "Use the onset timestamp to measure total recovery time and later rows to check that idle stayed at target.";
    } else {
      if (target) detail.push(`The reported target was ${target.rpm} rpm.`);
      check = target ? "Locate the onset of the dip and the first return to the held target in the timestamped RPM trace."
        : "What was the target RPM during these readings, and which timestamps mark the dip and the return?";
    }
  } else {
    detail.push("Row spacing alone cannot tell when engine speed recovered.");
    if (target) check = `Share timestamped actual RPM around the dip and the return to the held ${target.rpm} rpm target.`;
  }
  return { urgency: "UNDETERMINED", title: "Use the saved RPM rows to time recovery", detail: detail.filter(Boolean).join(" "), nextChecks: [check], sources: [] };
}
