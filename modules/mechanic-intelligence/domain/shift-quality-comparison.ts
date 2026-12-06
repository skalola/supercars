import type { ConsumerGuidance } from "./consumer-guidance";
import { asPressure, pressureAmount, pressureText, pressureUnit } from "./line-pressure-observations";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { logTimePattern, readLogTime } from "./sampling-window";
import { elapsedSeconds } from "./timestamp-sequence";

type Direction = "up" | "down" | "flat";
type Change = { direction: Direction; readings: string };
type RecordPair = { conditions: "matched" | "unmatched" | "unknown"; feel?: string; target?: Change; unspecifiedTarget?: Change; gauge?: Change; timing?: Change; duty?: boolean; noGauge?: boolean; otherChannel?: boolean };
type Request = "pressure" | "tracking" | "change";
const speedChange = String.raw`(?:[1-9]|10)\s*[-–]\s*(?:[1-9]|10)`;
const shifts = new RegExp(`^(matched|unmatched) (?:${speedChange} |up|down)?shifts?[:,]\\s*`, "i");
const describedPair = new RegExp(`^(?:the shop|we) compared two (?:${speedChange} |up|down)?shifts at the same load and (?:fluid )?temperature[.:]\\s+`, "i");
const complaint = new RegExp(`^(?:my|the) (?:${speedChange} |up|down)?shift (?:feels?|felt|got) (firmer|softer|harder|harsher|smoother) after (?:the (?:pressure command|pressure target) (changed|increased|decreased)|(?:the shop|the tcm) (raised|lowered|changed) the (?:pressure command|pressure target))$`, "i");
const pairVerb = "(?:went|changed|moved|rose|fell) from";
const reading = String.raw`${pressureAmount}\s*${pressureUnit}`;
const pressures = new RegExp(String.raw`^(?:the )?((?:line[- ])?pressure (?:target|command)|(?:the )?clutch tap|(?:virtual|calculated) main[- ]line gauge|(?:physical |mechanical )?main[- ]line (?:gauge|gage)) ${pairVerb} ${reading} to ${reading}$`, "i");
const times = new RegExp(`^(?:the )?(?:shaft[- ]ratio transition|measured shift) time ${pairVerb} (${logTimePattern}) to (${logTimePattern})$`, "i");
const linked = /^(?:for|on|during) (?:those|the) same (?:matched )?shifts[:,]?\s+/i;
const confirmed = /^(?:same shift phase, same load and same temperature|for (?:those|the) same matched shifts|at the same shift point, load and temperature)[:,.]?\s*/i;
const requests: ReadonlyArray<[Request, RegExp]> = [
  ["pressure", /^(?:did (?:the |my )?(?:main[- ]line |line )?pressure (?:actually )?(?:rise|increase|fall|drop|change)|was (?:the )?pressure (?:higher|lower))\?$/i],
  ["tracking", /^(?:did (?:the )?(?:line )?pressure (?:follow|track|respond to) the (?:command|target))\?$/i],
  ["change", /^(?:what (?:changed|does (?:that|this) (?:mean|show))|why (?:is|was) (?:the|my) shift (?:firmer|softer))\?$/i],
];
function direction(delta: number): Direction {
  return delta > 0 ? "up" : delta < 0 ? "down" : "flat";
}

function consistentTrend(field: string, change: Direction) {
  return (!/\brose from\b/i.test(field) || change === "up") && (!/\bfell from\b/i.test(field) || change === "down");
}

function observe(text: string, record: RecordPair) {
  for (const field of text.split(/,?\s+and\s+|;\s*|,\s+(?=\D)|\.\s+/i)) {
    const p = pressures.exec(field);
    if (p) {
      if (/mPa\b/.test(field)) return false;
      const first = asPressure(p[2], p[3]), second = asPressure(p[4], p[5]);
      if (/clutch tap|virtual|calculated/i.test(p[1])) { record.otherChannel = true; continue; }
      const role = /^pressure (?:target|command)$/i.test(p[1]) ? "unspecifiedTarget" : /(?:command|target)$/i.test(p[1]) ? "target" : "gauge";
      if (record[role] || !Number.isFinite(first.kPa) || !Number.isFinite(second.kPa)) return false;
      const delta = Number(second.kPa.toPrecision(14)) - Number(first.kPa.toPrecision(14));
      if (!consistentTrend(field, direction(delta))) return false;
      record[role] = { direction: direction(delta), readings: `${pressureText(first)} to ${pressureText(second)}` };
      continue;
    }
    const t = times.exec(field);
    if (t) {
      const first = readLogTime(t[1]), second = readLogTime(t[2]);
      if (!first?.seconds || !second?.seconds || record.timing) return false;
      const trend = direction(elapsedSeconds(first, second));
      if (!consistentTrend(field, trend)) return false;
      record.timing = { direction: trend, readings: `${first.label} to ${second.label}` };
      continue;
    }
    const feel = /^(?:the |my )?shift (?:felt|got|became) (firmer|harder|harsher|softer|smoother|the same)$/i.exec(field);
    if (feel && !record.feel) { record.feel = feel[1].toLowerCase(); continue; }
    if (/^(?:the )?(?:pressure control )?solenoid (?:duty(?: cycle)?|current) (?:increased|decreased|changed)$/i.test(field) && !record.duty) {
      record.duty = true;
      continue;
    }
    return false;
  }
  return true;
}

function interpret(record: RecordPair, request: Request): Pick<ConsumerGuidance, "title" | "detail" | "question"> {
  const { target, gauge, timing, feel } = record;
  const detail = [];
  if (feel) detail.push(`The shift felt ${feel}.`);
  if (target) detail.push(`The controller target went from ${target.readings}.`);
  if (record.unspecifiedTarget) detail.push(`The reported target went from ${record.unspecifiedTarget.readings}. Its pressure circuit was unspecified.`);
  if (record.duty) detail.push("Solenoid duty or current describes the electrical command. Its relationship to pressure depends on the fitted control system.");
  if (record.noGauge && !gauge) return { title: "Keep the change in shift feel as an observation",
    detail: "A firmer or softer shift can be useful to the shop even without a pressure reading. Note which shift changed and whether it happened hot or cold.",
    question: "Can the shop review its saved pressure and shaft-speed records for that gear change?" };
  if (record.otherChannel) detail.push("A clutch-tap measurement or calculated scan value cannot substitute for an independent main-line pressure measurement.");
  if (record.conditions !== "matched" && (gauge || timing)) return { title: "Match the two shifts first", detail: "Changes in load, fluid temperature or the sampled point can change the readings.",
    question: record.conditions === "unmatched" ? "Does the shop have a new pair for the same shift phase at comparable load and temperature?" : "Were these the same gear change under comparable load and temperature, with readings taken at the same phase?" };
  if (gauge) detail.push(`The main-line gauge went from ${gauge.readings}.`);
  const duration = timing?.direction === "up" ? "longer" : timing?.direction === "down" ? "shorter" : "unchanged";
  if (timing) detail.push(`The measured ratio transition went from ${timing.readings}. Its duration was ${duration}.`);
  if (!gauge && (request !== "change" || !timing)) return { title: "Check the measured pressure response",
    detail: [...detail, "Shift feel alone cannot establish how much pressure reached the circuit."].join(" "),
    question: "Does the shop have before-and-after main-line gauge readings from the same shift phase at comparable load and fluid temperature?" };
  if (!target && request === "tracking") return { title: "Compare the gauge with the controller target", detail: detail.join(" "),
    question: "What main-line pressure targets did the controller request at those two points?" };
  if (!gauge) return { title: `The measured shift duration was ${duration}`, detail: [...detail, "Compare with the fitted unit’s shift-time specification before judging shift quality. The recording does not measure pressure."].join(" ") };
  const change = { up: "rose", down: "fell", flat: "stayed level" }[gauge.direction];
  let title = `Measured main-line pressure ${change}`;
  if (target && target.direction !== "flat") {
    if (gauge.direction === "flat") title = "The pressure target changed and the gauge stayed level";
    else if (gauge.direction !== target.direction) title = "Measured pressure moved opposite to the target";
    else detail.push("The gauge moved in the requested direction. Compare each reading with its applicable gauge range to judge accuracy.");
  }
  if (target?.direction === "flat") detail.push(gauge.direction === "flat"
    ? "Both recorded values stayed level across the comparison." : "The target stayed level while measured pressure changed. The data show no target change to explain this response.");
  detail.push("A main-line reading describes the supply. Verifying clutch apply pressure or a specific faulty part requires separate evidence.");
  return { title, detail: detail.join(" ") };
}

export function shiftQualityComparison(inquiry: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  if (!/\bshifts?\b|\b(?:up|down)shifts?\b/i.test(inquiry)) return;
  const record: RecordPair = { conditions: "unknown" };
  let request: Request = "change";
  for (const [index, turn] of [inquiry, ...updates].entries()) {
    let report = turn.trim().replace(/[.!]$/, "");
    if (report.includes("?")) {
      const parts = report.split(/[.!]\s+(?=[^?!.]+\?$)/);
      const intent = parts.length === 2 && requests.find(([, pattern]) => pattern.test(parts[1]));
      if (!intent) return;
      request = intent[0];
      report = parts[0];
    }
    if (!index) {
      const owner = complaint.exec(report);
      if (owner) { record.feel = owner[1].toLowerCase(); continue; }
      const described = describedPair.exec(report);
      const context = described ?? shifts.exec(report);
      if (!context) return;
      record.conditions = described || context[1].toLowerCase() === "matched" ? "matched" : "unmatched";
      report = report.slice(context[0].length);
    } else if (/^(?:i (?:don't|don’t|do not) have (?:the |any )?(?:gauge|pressure) readings|no gauge readings (?:were taken|available))$/i.test(report)) {
      record.noGauge = true;
      continue;
    } else if (confirmed.test(report)) {
      if (record.conditions === "unmatched") return;
      record.conditions = "matched";
      report = report.replace(confirmed, "");
      if (!report) continue;
    } else if (linked.test(report)) report = report.replace(linked, "");
    // An unqualified reading after a complaint still needs confirmation of its conditions.
    else if (record.conditions !== "unknown" || !pressures.test(report)) return;
    if (!observe(report, record)) return;
  }
  return { ...interpret(record, request), topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [
    { label: "GM eight-speed shift adaptation example", href: transmissionServiceEvidence.shiftQuality.source.url },
    { label: "Ford comparison of commanded and measured line pressure", href: transmissionServiceEvidence.linePressure.source.url },
  ] };
}
