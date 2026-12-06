import { billedRotation } from "./front-wheel-positions";
import { locatedWorkshopReport } from "./workshop-report";

type Source = { turn: number; start: number; end: number };
type Observation = {
  test: "compression" | "command" | "motion" | "noise" | "rotation";
  component: string;
  position?: string;
  condition?: string;
  assembly?: string;
  signal?: string;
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
const commandTarget = "(?:to )?(on|off|open|close|closed|shut)$";
const commandActor = "(?:i|we|the (?:controller|scan tool|technician|shop))";
const activeCommand = new RegExp("^" + commandActor + " (?:commanded|requested) (.+?) " + commandTarget);
const unissuedCommand = new RegExp("^" + commandActor + " (?:did not|didn't|never) (?:command|request) (.+?) " + commandTarget);
const passiveCommand = new RegExp("^(.+?) (?:was|is) (?:commanded|requested) " + commandTarget);
const moving = /^(.*?) (?:spun|rotated|turned|moved|(?:was|is) (?:spinning|turning|rotating|moving))$/;
const stationary = /^(.*?) (?:(?:did not|didn't|does not|doesn't) (?:spin|rotate|turn|move)|never (?:spun|rotated|turned|moved|spins|rotates|turns|moves)|(?:stayed|remained|was|is) (?:still|stationary|stopped))$/;
function mechanicalSignal(text: string): Observation | undefined {
  const unissued = unissuedCommand.exec(text);
  const command = unissued ?? activeCommand.exec(text) ?? passiveCommand.exec(text);
  if (command) {
    const object = subject(command[1]);
    if (!object) return;
    const target = /^(?:close|closed|shut)$/.test(command[2]) ? "closed" : command[2];
    return unissued ? { ...object, test: "command", status: "unperformed", target }
      : { ...object, test: "command", status: "observed", response: target };
  }
  const negative = stationary.exec(text);
  const motion = negative ?? moving.exec(text);
  const object = motion && subject(motion[1]);
  if (object) return { ...object, test: "motion", status: "observed", response: negative ? "stationary" : "moving" };
}

// A road condition can localize an occurrence without identifying its source.
const noise = /^(?:(?:i|we) (hear|heard)|(the|a|our|my)) (?:a |the )?(hum|whine|rattle|noise|vibration)(?: (is present|is audible|occurs|disappears|stops|is absent))? (?:only )?(while (?:driving|moving|parked|stopped)|at (?:rest|a standstill)|when (?:the car|the vehicle|we) (?:is |are )?(?:moving|stopped))$/;
// "It" supplies the occurrence and condition only. The conversation interpreter
// must already have a single named symptom before it can bind this observation.
const referredNoise = /^(?:(?:it|the sound) (goes away|disappears|stops|is absent|is audible|is present)|(?:i|we) (?:still )?(hear|heard|can hear|could hear|cannot hear|can't hear|couldn't hear|could not hear) it) (while (?:parked|stopped|driving|moving)|at (?:rest|a standstill)|when (?:i|we) (?:stop|stopped)|when (?:the car|the vehicle) is (?:moving|stopped))$/;
function otherWorkshopTest(text: string): Observation | undefined {
  if (billedRotation(text)) return { component: "tire", test: "rotation", status: "documented" };
  const referred = referredNoise.exec(text);
  if (referred) return { component: "vehicle", test: "noise", status: "observed",
    condition: /moving|driving/.test(referred[3]) ? "moving" : "stationary",
    response: /away|disappears|stops|absent|cannot|could not|can.t|couldn.t/.test(referred[1] ?? referred[2]) ? "absent" : "present" };
  const match = noise.exec(text);
  if (!match || (!match[1] && !match[4]) || (match[1] && match[4])) return;
  return { component: "vehicle", test: "noise", signal: match[3], status: "observed",
    condition: /moving|driving/.test(match[5]) ? "moving" : "stationary",
    response: /disappears|stops|absent/.test(match[4] ?? "") ? "absent" : "present" };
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
