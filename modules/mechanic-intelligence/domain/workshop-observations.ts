import { billedRotation } from "./front-wheel-positions";
import { locatedWorkshopReport } from "./workshop-report";

type Source = { turn: number; start: number; end: number };
type Observation = {
  test: "compression" | "command" | "motion" | "noise" | "rotation";
  component: string;
  position?: string;
  condition?: string;
  assembly?: string;
  response?: string;
  target?: string;
  status: "observed" | "unperformed" | "performed" | "result-unknown" | "documented";
};
type SourcedObservation = Observation & { source: Source };

const cylinder = /\bcyl(?:inder)?\s*#?\s*([1-9]\d?)\b/g;
const mode = /\b(?:dry|wet)\b/g;
const pressure = /(?<![\w.+−-])(\d+(?:\.\d+)?)\s*(psi|kpa|bar|mpa)\b/g;
const notRun = /\b(?:(?:haven't|have not|didn't|did not|never) (?:yet )?(?:perform(?:ed)?|run|do|done)|(?:wasn't|was not|hasn't been|has not been) (?:done|run|performed))\b/;
const unknownResult = /^(?:(?:the|its) )?(?:result|reading|outcome) (?:is|was) (?:unknown|unavailable|not (?:recorded|reported))$/;
const qualitativePressure = /\b(low|high)(?= (?:cranking )?compression\b)|\b(?:the )?gauge reading (rose|fell)\b/g;
const performed = /\b(?:performed|tested|completed|ran)\b/;

// Bind a single reading to a single cylinder and test condition. Mask the
// recognized fields first so extra clauses, alternatives and specifications
// cannot silently supply a measurement or a result.
function compression(text: string, precedingCompression: boolean): Observation | undefined {
  const wetRetest = precedingCompression && /\bwet retest\b/.test(text);
  if (!wetRetest && !/\bcompression\b/.test(text)) return;
  const qualitative = [...text.matchAll(qualitativePressure)];
  if (qualitative.length > 1) return;
  const ids = [...text.matchAll(cylinder)];
  const conditions = [...text.matchAll(mode)];
  const values = [...text.matchAll(pressure)];
  if (ids.length !== 1 || conditions.length > 1 || values.length + qualitative.length > 1) return;
  const unperformed = notRun.test(text);
  const frame = text.replace(notRun, " ").replace(qualitativePressure, " ").replace(cylinder, " ").replace(pressure, " ").replace(mode, " ")
    .replace(/\b(?:compression|cranking|test|retest|reading|check|the|a|on|at|of|has|had|my|our|in|we|i|it|was|is|gave|read|reads|measured|measures|showed|registered|returned|performed|tested|completed|ran)\b/g, " ")
    .replace(/[\s:=,]+/g, "");
  if (values[0] && !Number.isFinite(Number(values[0][1]))) return;
  const response = values[0] ? Number(values[0][1]) + " " + values[0][2] : qualitative[0]?.[1] ?? qualitative[0]?.[2];
  if (frame && !(frame === "and" && qualitative[0]?.[2] && text.endsWith(qualitative[0][0]))) return;
  if ((unperformed && response) || (!unperformed && !response && !performed.test(text))) return;
  return { component: "cylinder", position: ids[0][1], test: "compression", condition: conditions[0]?.[0],
    status: unperformed ? "unperformed" : response ? "observed" : "performed", response };
}

const part = /^(?:(?:the|my|our) )?(?:(left|right)[ -](front|rear)|(front|rear)[ -](left|right))?\s*(?:((?:electric )?(?:radiator|cooling|condenser)|electric) )?(fan(?: blades)?|blades|wheel|tire|tyre|pump|valve|shutter|flap)$/;
function subject(text: string) {
  const result = part.exec(text);
  if (!result) return;
  const [, side, axle, reversedAxle, reversedSide, assembly, name] = result;
  if (assembly && !name.startsWith("fan")) return;
  return { assembly, component: name === "fan blades" ? "fan" : name === "tyre" ? "tire" : name,
    position: side || reversedSide ? [axle || reversedAxle, side || reversedSide].join("-") : undefined };
}
const activeCommand = /^(?:i|we|the (?:controller|scan tool|technician|shop)) (?:commanded|requested) (.+?) (?:to )?(on|off|open|closed)$/;
const unissuedCommand = /^(?:i|we|the (?:controller|scan tool|technician|shop)) (?:did not|didn't|never) (?:command|request) (.+?) (?:to )?(on|off|open|closed)$/;
const passiveCommand = /^(.+?) (?:was|is) (?:commanded|requested) (?:to )?(on|off|open|closed)$/;
const physicalMotion = /^(.+?) (?:(?:(?:did not|didn't|does not|doesn't|never) (?:spin|rotate|turn|move)|(?:stayed|remained|was|is) (?:still|stationary|stopped))|(spun|rotated|turned|(?:was|is) (?:spinning|turning|rotating)))$/;
function mechanicalSignal(text: string): Observation | undefined {
  const unissued = unissuedCommand.exec(text);
  if (unissued) {
    const object = subject(unissued[1]);
    if (object) return { ...object, test: "command", status: "unperformed", target: unissued[2] };
  }
  const command = activeCommand.exec(text) ?? passiveCommand.exec(text);
  const match = command ?? physicalMotion.exec(text);
  const object = match && subject(match[1]);
  if (!match || !object) return;
  return { ...object, test: command ? "command" : "motion", status: "observed",
    response: command ? match[2] : match[2] ? "moving" : "stationary" };
}

// A road condition can localize an occurrence without identifying its source.
const noise = /^(?:(?:i|we) (hear|heard)|(the|a|our|my)) (?:a |the )?(?:hum|whine|rattle|noise|vibration)(?: (is present|is audible|occurs|disappears|stops|is absent))? (?:only )?(while (?:driving|moving|parked|stopped)|at (?:rest|a standstill)|when (?:the car|the vehicle|we) (?:is |are )?(?:moving|stopped))$/;
function otherWorkshopTest(text: string): Observation | undefined {
  if (billedRotation(text)) return { component: "tire", test: "rotation", status: "documented" };
  const match = noise.exec(text);
  if (!match || (!match[1] && !match[3]) || (match[1] && match[3])) return;
  return { component: "vehicle", test: "noise", status: "observed",
    condition: /moving|driving/.test(match[4]) ? "moving" : "stationary",
    response: /disappears|stops|absent/.test(match[3] ?? "") ? "absent" : "present" };
}

export function workshopObservations(turns: readonly string[]) {
  const facts: SourcedObservation[] = [];
  const questions: Source[] = [];
  turns.forEach((raw, turn) => {
    const clauses = locatedWorkshopReport(raw);
    for (const [i, clause] of clauses.entries()) {
      const source = { turn, start: clause.start, end: clause.end };
      if (clause.role === "question") questions.push(source);
      if (clause.role !== "observation") continue;
      const previous = facts.at(-1);
      const precedingCompression = previous?.test === "compression" && previous.source.turn === turn
        && previous.source.end === clauses[i - 1]?.end;
      const fact = compression(clause.text, precedingCompression) ?? mechanicalSignal(clause.text) ?? otherWorkshopTest(clause.text);
      if (!fact) continue;
      const next = clauses[i + 1];
      if (fact.status === "performed" && next && unknownResult.test(next.text)
        && /^(?:;|,?\s+but)\s*$/i.test(raw.slice(clause.end, next.start))) {
        fact.status = "result-unknown";
        source.end = next.end;
      }
      facts.push({ ...fact, source });
    }
  });
  return { facts, questions };
}
