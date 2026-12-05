import { readLogFact, type LogFact } from "./log-interval";
import { recordedMeasurement, type RecordedMeasurement } from "./recorded-measurement";
import { readSamplingWindow, type SampledWindow } from "./sampling-window";
import { measurementQuestionStart, measurementRevision, splitMeasurementInquiry } from "./measurement-report";

// Keep source and time coverage attached to the observation that supplied them.
type CaptureWindow =
  | { kind: "single" }
  | (SampledWindow & { afterDip?: boolean });

export type MeasurementObservation =
  | LogFact
  | RecordedMeasurement
  | { source: "witness"; quantity: "travel"; member: string; movement: string }
  | { source: "reported"; quantity: "engineSpeed" }
  | { source: "logger"; quantity: "engineSpeed"; window: CaptureWindow }
  | { source: "unresolved" };

const engineSpeedDip = /^(?:the |my )?(?:engine speed|engine rpm|rpm|revs|idle(?: speed)?) (?:briefly )?(?:dipped|fell|sagged|dropped|blipped down)(?: under load)?(?: (?:when|after|as) (?:the )?(?:fans?|a\/?c|compressor|load) (?:came on|kicked in|switched on|was applied))?$/i;
const singleSample = /^(?:(?:(?:my|our|the) (?:log|trace|recording) (?:only )?(?:has|shows|contains)|(?:I|we) (?:only )?(?:captured|recorded|logged)) (?:just |only )?(?:(?:that|the) first|one|a single) (?:speed |rpm )?(?:point|sample|reading))$/i;

const uncertain = /\b(?:never|not|might|if|would|could|perhaps|maybe|didn['’]t|instead|then|afterward|both views|pretend\w*|simulated)\b/i;
const directTravel = /^(?:(?:with (?:my|our) own eyes|in person|by eye),? )?(?:I|we|(?:the|my|our) (?:mechanic|technician|helper)) (?:also )?(?:saw|watched|directly observed) (?:the |its )?((?:wastegate |actuator )?(?:arm|rod|linkage)|flap|shutter|valve) (move|open|close|(?:reach|hit) (?:the |its )(?:open |closed )?stop)(?: (?:by eye|in person|with (?:my|our) own eyes))?$/i;
const endedAtFirst = /^(?:the |my |our )?(?:log|datalog|trace|capture|recording) (?:stops?|ends?|stopped|ended|cuts? off) (?:on|at|after) (?:the |its )?(?:very )?first (?:dot|sample|point|reading)$/i;
function readStatement(statement: string, prior?: MeasurementObservation): MeasurementObservation {
  if (uncertain.test(statement)) return { source: "unresolved" };
  const recording = recordedMeasurement(statement, prior?.source === "scanReadout");
  if (recording) return recording;
  const witness = directTravel.exec(statement);
  if (witness) return { source: "witness", quantity: "travel", member: witness[1].toLowerCase(), movement: witness[2].toLowerCase() };
  if (engineSpeedDip.test(statement)) return { source: "reported", quantity: "engineSpeed" };

  const log = readLogFact(statement);
  if (log) return log;
  const window = readSamplingWindow(statement);
  if (window?.kind === "setting") return { source: "loggerSetting", periodSeconds: window.periodSeconds };

  // An unnamed log inherits a quantity only from the immediately preceding dip.
  if (prior?.source === "reported" && prior.quantity === "engineSpeed") {
    if (endedAtFirst.test(statement) || (singleSample.test(statement) && /\b(?:only|just|one|single)\b/i.test(statement))) {
      return { source: "logger", quantity: "engineSpeed", window: { kind: "single" } };
    }
    if (window) return { source: "logger", quantity: "engineSpeed", window };
  }
  return { source: "unresolved" };
}

export function readMeasurementObservations(report: string, previous?: MeasurementObservation): MeasurementObservation[] {
  const statements = report.replace(/^from (?:the|that) same log,\s*/i, "").split(/[.!;]+(?:\s+|$)|,?\s+and\s+(?=(?:I|we|my helper|the technician) (?:also )?(?:saw|watched|directly observed)\b)/i).filter(Boolean);
  const result: MeasurementObservation[] = [];
  // Split only when both clauses independently identify their evidence. An
  // "and" inside an endpoint range stays attached to its own channel.
  const clauses = statements.flatMap(statement => {
    for (const join of statement.matchAll(/,?\s+(?:but|while|and)\s+/gi)) {
      const left = statement.slice(0, join.index);
      const right = statement.slice(join.index + join[0].length);
      const first = readLogFact(left), second = readLogFact(right);
      if ((first && second) || (first && readSamplingWindow(right)?.kind === "setting")
        || (second && readSamplingWindow(left)?.kind === "setting")) return [left, right];
    }
    return [statement];
  });
  for (const raw of clauses) {
    const statement = raw.trim();
    // "After X, I logged Y" and "I logged Y after X" bind to the same event.
    const leading = /^after (.+?),\s*(.+)$/i.exec(statement);
    const trailing = leading ? undefined : /^(.+?) after (.+)$/i.exec(statement);
    const dip = leading?.[1] ?? trailing?.[2];
    const capture = leading?.[2] ?? trailing?.[1];
    if (dip && capture && engineSpeedDip.test(dip)) {
      const window = readSamplingWindow(capture);
      if (window?.kind === "series") {
        result.push({ source: "reported", quantity: "engineSpeed" },
          { source: "logger", quantity: "engineSpeed", window: { ...window, afterDip: true } });
        continue;
      }
    }
    const joined = /^(.+?)\s+and\s+(.+)$/i.exec(statement);
    if (joined && engineSpeedDip.test(joined[1])) {
      const dip: MeasurementObservation = { source: "reported", quantity: "engineSpeed" };
      const logger = readStatement(joined[2], dip);
      if (logger.source === "logger" || logger.source === "loggerSetting") { result.push(dip, logger); continue; }
    }
    result.push(readStatement(statement, result.at(-1) ?? previous));
  }
  return result;
}

// Carry only an explicit plot reference or an additive witness report across turns.
export function previousEvidenceForFollowUp(previous: string | undefined, message: string) {
  if (!previous || measurementRevision(message)) return;
  const statements = (text: string) => splitMeasurementInquiry(text)
    .filter(segment => !segment.endsWith("?") && !measurementQuestionStart.test(segment)).join(". ");
  const report = statements(message);
  const current = readMeasurementObservations(report);
  if (current.some(item => item.source === "rowInterval") && /^from (?:the|that) same log,/i.test(report)) {
    const earlier = readMeasurementObservations(statements(previous));
    if (earlier.length === 1 && earlier[0].source === "commandChange"
      && current.length === 1 && current[0].source === "rowInterval" && current[0].channel === "throttlePosition") return earlier;
    if (earlier.some(item => item.source === "loggerSetting") && earlier.every(item => item.source === "loggerSetting" || item.source === "reported")) return earlier;
  }
  if (current.length !== 1) return;
  const refersToPlot = current[0].source === "unlinkedPlot";
  if (!refersToPlot && !(current[0].source === "witness" && /\balso\b/i.test(report))) return;
  const earlier = readMeasurementObservations(statements(previous));
  if (refersToPlot) return earlier.length === 1 && earlier[0].source === "scanReadout" ? earlier : undefined;
  if (earlier.some(item => item.source === "displayRecording")
    && earlier.every(item => item.source === "displayRecording" || item.source === "scanReadout")) return earlier;
}
