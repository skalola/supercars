import { readSamplingWindow, type SampledWindow } from "./sampling-window";
import { measurementQuestionStart, measurementRevision, splitMeasurementInquiry } from "./measurement-report";

// Keep source and time coverage attached to the observation that supplied them.
type CaptureWindow =
  | { kind: "single" }
  | (SampledWindow & { afterDip?: boolean });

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

const screenCopy = "(?:screen[- ]?(?:shot|grab|capture)|screen recording)";
const scanSource = String.raw`(?:(?:the |my |our )?(?:scan data|scan[- ]tool (?:data|display)|scanner readings|diagnostic readout)|(?:the |my |our )?${displayDevice}(?: screen)?|${displayContent})`;
const screenCapture = new RegExp(String.raw`^(?:${reporter} (?:screen[- ]recorded|(?:took|saved|captured|made) (?:a |the )?${screenCopy} of)|(?:the |my |our )?${screenCopy} (?:shows|captures|is of)) ${scanSource}(?: during (?:a|the) [\w-]+ sweep)?$`, "i");
const scanReadout = /^(?:(?:the |my |our )?(?:scan tool|scan tablet|scanner) (?:says|shows|reports) (?:the )?[\w-]+ (?:moved|opened|closed)|(?:the )?[\w -]{0,30}scan (?:value|reading) (?:rose|fell|changed))$/i;
const uncertain = /\b(?:never|not|might|if|would|could|perhaps|maybe|didn['’]t|instead|then|afterward|both views|pretend\w*|simulated)\b/i;
const directTravel = /^(?:(?:with (?:my|our) own eyes|in person|by eye),? )?(?:I|we|(?:the|my|our) (?:mechanic|technician|helper)) (?:also )?(?:saw|watched|directly observed) (?:the |its )?((?:wastegate |actuator )?(?:arm|rod|linkage)|flap|shutter|valve) (move|open|close|(?:reach|hit) (?:the |its )(?:open |closed )?stop)(?: (?:by eye|in person|with (?:my|our) own eyes))?$/i;
const endedAtFirst = /^(?:the |my |our )?(?:log|datalog|trace|capture|recording) (?:stops?|ends?|stopped|ended|cuts? off) (?:on|at|after) (?:the |its )?(?:very )?first (?:dot|sample|point|reading)$/i;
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
    const window = readSamplingWindow(statement);
    if (window) return { source: "logger", quantity: "engineSpeed", window };
  }
  return { source: "unresolved" };
}

export function readMeasurementObservations(report: string): MeasurementObservation[] {
  const statements = report.split(/[.!;]+(?:\s+|$)|,?\s+and\s+(?=(?:I|we|my helper|the technician) (?:also )?(?:saw|watched|directly observed)\b)/i).filter(Boolean);
  const result: MeasurementObservation[] = [];
  for (const raw of statements) {
    const statement = raw.trim();
    // "After X, I logged Y" and "I logged Y after X" bind to the same event.
    const leading = /^after (.+?),\s*(.+)$/i.exec(statement);
    const trailing = leading ? undefined : /^(.+?) after (.+)$/i.exec(statement);
    const dip = leading?.[1] ?? trailing?.[2];
    const capture = leading?.[2] ?? trailing?.[1];
    if (dip && capture && engineSpeedDip.test(dip)) {
      const window = readSamplingWindow(capture);
      if (window) {
        result.push({ source: "reported", quantity: "engineSpeed" },
          { source: "logger", quantity: "engineSpeed", window: { ...window, afterDip: true } });
        continue;
      }
    }
    result.push(readStatement(statement, result.at(-1)));
  }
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
