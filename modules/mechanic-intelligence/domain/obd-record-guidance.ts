import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { numeral } from "./measurement-quantity";
import { diagnosticCodeToken } from "./diagnostic-catalog";
import { measurementQuestionStem } from "./measurement-report";

export const freezeFrameDescription = "Freeze-frame data records conditions such as engine speed and temperature when the fault was logged.";
export const incompleteMonitorDescription = "An incomplete readiness monitor has yet to finish its evaluation.";

const frameSource = { label: "EPA overview of OBD monitors and stored fault information", href: "https://nepis.epa.gov/Exe/ZyPURL.cgi?Dockey=P100KPTW.TXT" };
const readinessSource = { label: mechanic100Sources.epaMonitorReadiness.title, href: mechanic100Sources.epaMonitorReadiness.href };
function finding(title: string, detail: string, source = frameSource, question?: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", topic: "OBD_RECORD", title, detail, sources: [source], ...(question && { question }) };
}

const definition = /^(?:what (?:is|are) (?:a |the )?freeze[- ]frame(?: data| records?)?|what does (?:a |the )?freeze[- ]frame (?:record|show|capture))\??$/;
const faultTime = "(?:when|at the time) (?:an? |the )?(?:engine )?(?:fault|fault code|code) (?:was (?:logged|set|stored|detected)|occurred)";
const identifyRecord = new RegExp(`^(?:which|what) (?:record|snapshot|data) (?:identifies|captures|records|shows|preserves|contains) (?:the )?(?:operating|engine) conditions (?:captured |present )?${faultTime}\\?$`);
const monitorName = "catalyst|evap|oxygen sensor|emissions";
const readiness = new RegExp(`^(?:the |a |my )?(${monitorName}) (?:readiness )?monitor (?:is |was |shows |says |reads )?(?:listed as |reported as )?((?:supported (?:but|and) )?(?:incomplete|not ready|complete|ready)|unsupported|not supported)(?: (?:after|since) (?:memory was reset|clearing (?:the )?codes|a reset))?$`);
const statusQuestion = /^(?:(?:which|what) (?:conclusion|result) is (?:justified|supported)|what does (?:this|that|this status|that status|it) mean|does (?:this|that) mean it (?:passed|failed)|(?:has|did) (?:this |the )?monitor (?:run|finish|finished)|is (?:this|the) monitor (?:ready|complete))\?$/;
const componentQuestion = new RegExp(`^(?:did (?:the |my )?(${monitorName}) (?:pass|fail)|(?:has|is) (?:the |my )?(${monitorName}) (?:failed|faulty)|(?:should|must) i replace (?:the |my )?(${monitorName}))\\?$`);
function monitorStatus(report: string, question: string) {
  const monitor = readiness.exec(report.replace(/^(?:my|the) (?:scanner|scan tool) (?:says|shows) /, ""));
  if (!monitor) return;
  if (monitor[1] === "evap" && /^(?:did|does) (?:the )?(?:purge|vent) valve seal\?$/.test(question)) {
    return finding("Check the valve separately", "The scan reports monitor readiness. Confirming a valve seal requires an observation across that valve in its specified power state.",
      readinessSource, "What flow was observed across the isolated valve under the specified test conditions?");
  }
  if (!statusQuestion.test(question) && !componentQuestion.exec(question)?.slice(1).includes(monitor[1])) return;
  const state = monitor[2].replace(/^supported (?:but|and) /, "");
  if (state === "not supported" || state === "unsupported") return finding("The monitor is reported as unsupported",
    "The scan lists this monitor as unsupported for this configuration. There is no completion or component verdict in that status.", readinessSource);
  if (state === "incomplete" || state === "not ready") return finding("The monitor has yet to finish",
    incompleteMonitorDescription + " This status alone cannot establish whether the component passed or failed.", readinessSource);
  return finding("The monitor has completed", "Readiness records completion of the monitor. Consult the associated test results and diagnostic codes to evaluate a component fault.", readinessSource);
}

const channels = {
  "engine speed": ["rpm"],
  "coolant temperature": ["°c", "°f"],
  "vehicle speed": ["mph", "km/h"],
};
type Channel = keyof typeof channels;
const channelNames = Object.keys(channels).join("|");
const observation = new RegExp(String.raw`^(?:the |my )?(freeze[- ]frame(?: data)?(?: for (${diagnosticCodeToken}))?|live data) (?:shows|reports|reads) (?:an? |the )?(${channelNames})(?: of| at| is)? (${numeral})\s*(rpm|mph|km/h|(?:degrees?\s*|°\s*)?[cf])$`, "i");
const historical = new RegExp(`^what was (?:the )?(${channelNames}) (?:${faultTime}|when (${diagnosticCodeToken}) was (?:logged|set|stored|detected))\\?$`, "i");
const selectFrame = new RegExp(`^(?:use )?(?:the )?freeze[- ]frame for (${diagnosticCodeToken})[.]?$`, "i");
const current = new RegExp(`^what is (?:the )?(?:current (${channelNames})|(${channelNames}) (?:now|right now))\\?$`);

function readObservation(report: string) {
  const match = observation.exec(report);
  if (!match) return;
  const [, source, code, name, rawValue, rawUnit] = match;
  const channel = name as Channel;
  const unit = rawUnit.replace(/^(?:degrees?\s*|°\s*)?([cf])$/, "°$1");
  const value = Number(rawValue.replaceAll(",", ""));
  if (!channels[channel].includes(unit) || !Number.isFinite(value) || (channel !== "coolant temperature" && value < 0)) return;
  return { live: source === "live data", code, channel, label: `${value} ${unit.startsWith("°") ? unit.toUpperCase() : unit}` };
}

function timedReading(reports: string[], question: string, followUp?: string) {
  const stored = historical.exec(question);
  const live = current.exec(question);
  const channel = (stored?.[1] ?? live?.[1] ?? live?.[2]) as Channel | undefined;
  if (!channel || !reports.length) return;
  const readings = reports.map(readObservation);
  if (!readings.every(reading => reading !== undefined)) return;
  const wantLive = !!live;
  const code = stored?.[2];
  const matches = readings.filter(r => r.live === wantLive && r.channel === channel && (!code || r.code === code));
  let reading = matches.at(0);
  if (matches.length > 1) {
    if (followUp === undefined) return finding("Identify the scan record", "More than one reported reading fits the request.",
      frameSource, "Which fault event or scan timestamp should be used?");
    const selected = selectFrame.exec(followUp.trim().toLowerCase());
    if (!selected) return;
    const candidates = matches.filter(r => r.code === selected[1]);
    if (candidates.length !== 1) return;
    reading = candidates[0];
  } else if (followUp !== undefined) {
    if (reading) return;
    reading = readObservation(followUp.trim().toLowerCase().replace(/\.$/, ""));
    if (!reading || reading.live !== wantLive || reading.channel !== channel || (code && reading.code !== code)) return;
  }
  const event = code ? `for ${code.toUpperCase()}` : "for that fault";
  if (!reading) return finding(`Confirm the ${wantLive ? "live reading" : "stored reading"}`, freezeFrameDescription,
    frameSource, `What ${channel} does the ${wantLive ? "live data show now" : `freeze frame ${event} show`}?`);
  const provenance = reading.live ? "reported live data" : `stored freeze frame${reading.code ? " for " + reading.code.toUpperCase() : ""}`;
  return finding(reading.label, `The ${provenance} shows ${channel} of ${reading.label} ${wantLive ? "at the current scan" : "at the fault event"}. ${freezeFrameDescription}`);
}

export function obdRecordGuidance(raw: string, followUp?: string): ConsumerGuidance | undefined {
  const stem = measurementQuestionStem(raw).trim().toLowerCase();
  if (followUp === undefined && (definition.test(stem) || identifyRecord.test(stem))) {
    return finding("Freeze-frame data", freezeFrameDescription);
  }
  const clauses = stem.split(/\.\s+|;\s*/);
  const question = clauses.pop();
  if (!question || !clauses.length) return;
  if (followUp === undefined && clauses.length === 1) {
    const status = monitorStatus(clauses[0], question);
    if (status) return status;
  }
  return timedReading(clauses, question, followUp);
}
