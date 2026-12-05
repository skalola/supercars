import { matchCircuitApplication, otherCircuit } from "./circuit-principle";
import { reportedProbePair } from "./circuit-probe-report";
import type { CircuitObservation } from "./circuit-observation";
import { measurementQuestionStem, measurementRevision } from "./measurement-report";

export const unloaded = /\b(?:unplugged|disconnected|open[- ]circuit|with(?:out| no) (?:a |the )?load|no (?:operating )?current|unloaded)\b/i;
export const loaded = /\b(?:(?:under|at) (?:the specified |specified )?load|drawing (?:its |the )?(?:(?:specified|normal|operating|test) )*current|carrying (?:operating )?current|current (?:was |is )?flowing|(?:with|while) (?:the )?(?:cabin blower|blower motor|fuel pump|starter motor) (?:was |is )?(?:running|operating) at (?:the )?(?:prescribed|specified) (?:speed|setting))\b/i;
const ohmsMode = /\bohm(?:s|meter)?\b|continuity|resistance (?:reading|test|measurement)/i;
const isolated = /\b(?:isolated|disconnected (?:from (?:all |any )?power|at both ends)|removed (?:from the (?:car|vehicle)|and (?:bench[- ]tested|isolated)))\b/i;
const energized = /\b(?:(?:was|is|still|while|remained|left|kept) (?:externally )?(?:powered|energized|live)|(?:powered|energized|live) (?:blower|pump|starter|circuit|wiring|wire|terminal)|(?:supplying|applying) (?:vehicle |battery )?voltage|(?:vehicle |battery )?voltage (?:was |is )?(?:still )?present|key[- ]on prime)\b/i;
const conditional = /\b(?:if|unless|maybe|possibly|might|would|suppos\w*|assum\w*|hypothetical\w*|unsure|unknown|whether|cannot recall|could not recall)\b/i;
const proposed = /^(?:please |next[, ]+)?(?:test|measure|check|repeat|connect|disconnect)\b|\b(?:manual|procedure|guide) (?:says|calls for|specifies|requires)|\b(?:will|should|must|need to|going to|plan to|told to|supposed to|recommend\w*)\b/i;
const duringCranking = /\bduring (?:the |a )?(?:slow )?crank(?:ing)?\b/i;
const differentTime = /\b(?:yesterday|last week|earlier|later|previously|before|after|another (?:test|vehicle)|different (?:test|vehicle))\b/i;
const negative = /\b(?:no (?:evidence|proof|confirmation|indication)(?: of| that)?|no (?:external |vehicle |battery )?voltage (?:was |is )?present|not|never|wasn['’]t|isn['’]t|weren['’]t|didn['’]t)\b/i;
const capacity = /\b(?:carry|handle|supply|deliver|support|pass)\b[^.?!]{0,55}\b(?:current|load|amps?|amperage)\b|\bdraws? (?:its |the )?(?:normal |operating )?current\b|\b(?:clear|prove|work)\b[^.?!]{0,40}\b(?:under|at) (?:its |the )?(?:normal |operating |full )load\b/i;
const questionStart = /^(?:can|could|does|will|would|is|are|should|what|why|where|which|how)\b/i;
const feed = /\b(?:feed|positive|supply[- ](?:wire|cable|lead|path))\b/i;
const ground = /\b(?:return|ground|negative)\b/i;
const whole = /\b(?:whole|entire|both)\b/i;

function splitInquiry(text: string) {
  const stem = measurementQuestionStem(text);
  return (measurementRevision(stem)?.text ?? stem).split(/(?<=[.!?])\s+|[,;]\s+(?=(?:can|could|does|will|would|should|what|where|which|how)\b)/i)
    .map(part => part.trim()).filter(Boolean);
}

function capacityIn(parts: readonly string[]): CircuitObservation["question"] | undefined {
  const questions = parts.filter(part => (part.endsWith("?") || questionStart.test(part)) && capacity.test(part)
    && !/\b(?:valid|reliable|repeat|meter mode|what if|suppose|how (?:many|much))\b/i.test(part));
  if (questions.length !== 1) return;
  const question = questions[0];
  if (whole.test(question)) return "CIRCUIT_CAPACITY";
  // A pronoun can refer to a single previously named lead. Prefer the named subject in the question.
  const subject = feed.test(question) || ground.test(question) ? question : parts.filter(part => !questionStart.test(part) && !part.endsWith("?")).join(" ");
  const positive = feed.test(subject), negativeSide = ground.test(subject);
  return positive === negativeSide ? "CIRCUIT_CAPACITY" : positive ? "FEED_CAPACITY" : "RETURN_CAPACITY";
}

export function requestedCapacity(text: string) {
  return capacityIn(splitInquiry(text));
}

const missingPoints = /\b(?:probes?|probe (?:locations?|points?)|test points?|meter leads?)\b[^.?!]{0,40}\b(?:unknown|missing|(?:never|not) (?:recorded|documented|listed|known))\b|\b(?:unknown|missing|unrecorded) (?:probe locations?|test points?)\b/i;

export function circuitReportFacts(text: string, id = matchCircuitApplication(text)) {
  const parts = splitInquiry(text);
  const statements = parts.filter(part => !part.endsWith("?") && !questionStart.test(part));
  const hasUncertainLoad = statements.some(part => (conditional.test(part) || negative.test(part))
    && /\b(?:running|drawing|powered|energized|isolated|load|unplugged|flowing)\b/i.test(part));
  const asserted = statements.filter(part => !conditional.test(part) && !negative.test(part) && !differentTime.test(part) && !proposed.test(part));
  const pairs = asserted.map(part => reportedProbePair(id, part)).filter(pair => pair !== undefined);
  const states = new Set<CircuitObservation["load"]>();
  for (const part of asserted) {
    if (loaded.test(part) || (id === "starter" && duringCranking.test(part))) states.add("OPERATING");
    if (isolated.test(part)) states.add("ISOLATED");
    else if (unloaded.test(part)) states.add("UNLOADED");
    if (energized.test(part) && !/\b(?:meter|tester) (?:was |is )?(?:externally )?(?:powered|energized)\b/i.test(part)) states.add("ENERGIZED");
  }
  const conflicting = (states.has("OPERATING") && (states.has("ISOLATED") || states.has("UNLOADED")))
    || (states.has("ISOLATED") && states.has("ENERGIZED"));
  let load: CircuitObservation["load"] = "UNKNOWN";
  const ohms = ohmsMode.test(statements.join(" "));
  const uncertainPower = statements.some(part => (conditional.test(part) || negative.test(part))
    && /\b(?:powered|energized|isolated|live|voltage (?:was |is )?present)\b/i.test(part));
  if (ohms && states.has("ENERGIZED") && !uncertainPower && !conflicting) load = "ENERGIZED";
  else if (!hasUncertainLoad && !conflicting) {
    // External voltage can still be present at a disconnected harness. Give powered ohms priority.
    if (states.has("OPERATING")) load = "OPERATING";
    else if (states.has("ENERGIZED") && (!states.has("UNLOADED") || ohms)) load = "ENERGIZED";
    else if (states.has("ISOLATED")) load = "ISOLATED";
    else if (states.has("UNLOADED")) load = "UNLOADED";
  }
  return { load, hasReport: statements.length > 0, pair: pairs.length === 1 ? pairs[0] : undefined, uncertainLoad: hasUncertainLoad || conflicting, missingPoints: statements.some(part => missingPoints.test(part)),
    capacity: capacityIn(parts) };
}

export function groundCircuitObservation(text: string, extracted: CircuitObservation) {
  if (otherCircuit.test(text)) return { ...extracted, load: "UNKNOWN", question: "UNKNOWN" } as CircuitObservation;
  const facts = circuitReportFacts(text);
  return { ...extracted, load: facts.load, question: facts.capacity ?? extracted.question,
    ...(facts.pair ? { probeA: facts.pair[0], probeB: facts.pair[1] } : {}),
    ...(facts.missingPoints ? { probeA: "UNKNOWN", probeB: "UNKNOWN" } as const : {}) };
}
