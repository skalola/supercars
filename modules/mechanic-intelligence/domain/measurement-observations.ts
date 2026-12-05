import { measurementQuestionStart, measurementRevision, splitMeasurementInquiry } from "./measurement-report";

// Keep source and time coverage attached to the observation that supplied them.
type CaptureWindow =
  | { kind: "single" }
  | { kind: "series"; spacing: string; duration: string };

export type MeasurementObservation =
  | { source: "displayRecording" | "scanReadout"; quantity: "displayedChannel" }
  | { source: "witness"; quantity: "travel"; member: string; movement: string }
  | { source: "reported"; quantity: "engineSpeed" }
  | { source: "logger"; quantity: "engineSpeed"; window: CaptureWindow }
  | { source: "unresolved" };

const displayDevice = "(?:diagnostic tablet|scan tablet|scan tool|scan app|scanner|dashboard)";
const displayChannel = "(?:numbers|values|readings|data|(?:live[- ]data|pid|position) (?:plot|graph|trace))";
const displayContent = String.raw`(?:(?:the )?${displayChannel} (?:shown |displayed )?(?:on|from) (?:the |my |our )?${displayDevice}|(?:the |my |our )?${displayDevice} (?:display|screen))`;
const recording = "(?:video|recording|clip|movie|photo|picture)";
const reporter = "(?:I|we|(?:a|my|our|the) (?:buddy|helper|mechanic|technician))";
const recordAction = String.raw`(?:${reporter} (?:filmed|recorded|videoed)(?: only)?|${reporter} took a ${recording} of)`;
const recordingSubject = String.raw`(?:(?:my |our |the )?(?:phone )?${recording} (?:is of|shows|captures)|(?:my |our |the )?(?:camera|phone) (?:was )?(?:pointed|aimed) at)`;
const recordedDisplay = new RegExp(String.raw`^(?:${recordAction}|${recordingSubject}) ${displayContent}(?: (?:the whole time|throughout))?$`, "i");

const engineSpeedDip = /^(?:the |my )?(?:engine speed|engine rpm|rpm|revs|idle(?: speed)?) (?:briefly )?(?:dipped|fell|sagged|dropped|blipped down)(?: under load)?(?: (?:when|after|as) (?:the )?(?:fans?|a\/?c|compressor|load) (?:came on|kicked in|switched on|was applied))?$/i;
const singleSample = /^(?:(?:(?:my|our|the) (?:log|trace|recording) (?:only )?(?:has|shows|contains)|(?:I|we) (?:only )?(?:captured|recorded|logged)) (?:just |only )?(?:(?:that|the) first|one|a single) (?:speed |rpm )?(?:point|sample|reading))$/i;

const screenCapture = /^(?:(?:I|we) (?:screen[- ]recorded|took a screen(?:shot| recording) of)|(?:the|my|our) screen recording (?:shows|captures)) (?:the|my|our) (?:scan app|scan tool|scanner|diagnostic tablet)(?: screen)?(?: during (?:a|the) [\w-]+ sweep)?$/i;
const scanReadout = /^(?:(?:the |my |our )?(?:scan tool|scan tablet|scanner) (?:says|shows|reports) (?:the )?[\w-]+ (?:moved|opened|closed)|(?:the )?[\w -]{0,30}scan (?:value|reading) (?:rose|fell|changed))$/i;
const uncertain = /\b(?:never|not|might|if|would|could|perhaps|maybe|didn['’]t|instead|then|afterward|both views|pretend\w*|simulated)\b/i;
const directTravel = /^(?:I|we|(?:the|my|our) (?:mechanic|technician|helper)) (?:also )?(?:saw|watched|directly observed) (?:the |its )?((?:wastegate |actuator )?(?:arm|rod|linkage)|flap|shutter|valve) (move|open|close|(?:reach|hit) (?:the |its )(?:open |closed )?stop)(?: (?:by eye|in person))?$/i;
const endedAtFirst = /^(?:the |my |our )?(?:log|datalog|trace|capture|recording) (?:stops?|ends?|stopped|ended|cuts? off) (?:on|at|after) (?:the |its )?(?:very )?first (?:dot|sample|point|reading)$/i;
const sampledSeries = /^(?:(?:the|my|our) (?:log|datalog|trace|recording) (?:has|shows|contains)|(?:I|we) (?:logged|captured|recorded)) ((?:one|1) (?:reading|sample|point) (?:per|every) (?:second|minute)|(?:once|twice) (?:a|per) (?:second|minute)) for (\d+(?:\.\d+)?|one|two|three|four|five|ten|twenty|thirty|sixty) (seconds?|minutes?)$/i;

function readStatement(statement: string, prior?: MeasurementObservation): MeasurementObservation {
  if (uncertain.test(statement)) return { source: "unresolved" };
  if (screenCapture.test(statement) || recordedDisplay.test(statement)) return { source: "displayRecording", quantity: "displayedChannel" };
  if (scanReadout.test(statement)) return { source: "scanReadout", quantity: "displayedChannel" };
  const witness = directTravel.exec(statement);
  if (witness) return { source: "witness", quantity: "travel", member: witness[1].toLowerCase(), movement: witness[2].toLowerCase() };
  if (engineSpeedDip.test(statement)) return { source: "reported", quantity: "engineSpeed" };

  // An unnamed log inherits a quantity only from the immediately preceding dip.
  if (prior?.source === "reported" && prior.quantity === "engineSpeed") {
    if (endedAtFirst.test(statement) || (singleSample.test(statement) && /\b(?:only|just|one|single)\b/i.test(statement))) {
      return { source: "logger", quantity: "engineSpeed", window: { kind: "single" } };
    }
    const series = sampledSeries.exec(statement);
    if (series && !/^0+(?:\.0+)?$/.test(series[2])) return { source: "logger", quantity: "engineSpeed",
      window: { kind: "series", spacing: series[1].toLowerCase(), duration: series[2].toLowerCase() + " " + series[3].toLowerCase() } };
  }
  return { source: "unresolved" };
}

export function readMeasurementObservations(report: string): MeasurementObservation[] {
  const statements = report.split(/[.!;]+(?:\s+|$)|,?\s+and\s+(?=(?:I|we|my helper|the technician) (?:also )?(?:saw|watched|directly observed)\b)/i).filter(Boolean);
  const result: MeasurementObservation[] = [];
  for (const statement of statements) result.push(readStatement(statement.trim(), result.at(-1)));
  return result;
}

// A witness can add a physical observation after a display-only answer closed the turn.
export function previousDisplayForWitness(previous: string | undefined, message: string) {
  if (!previous || !/\balso\b/i.test(message) || measurementRevision(message)) return;
  const statements = (text: string) => splitMeasurementInquiry(text)
    .filter(segment => !segment.endsWith("?") && !measurementQuestionStart.test(segment)).join(". ");
  const report = statements(message);
  if (!/\balso\b/i.test(report)) return;
  const current = readMeasurementObservations(report);
  if (current.length !== 1 || current[0].source !== "witness") return;
  const earlier = readMeasurementObservations(statements(previous));
  if (earlier.some(item => item.source === "displayRecording")
    && earlier.every(item => item.source === "displayRecording" || item.source === "scanReadout")) return earlier;
}
