import { locatedWorkshopReport } from "../workshop-report";
import { workshopObservations } from "../workshop-observations";
import { operatingConditions } from "./operating-conditions";

const profiles = [
  { name: "pump", pattern: "(?:(?:fuel|coolant|oil|transfer|circulation|washer) )?pump",
    response: "outlet pressure or delivered flow", effect: "outlet pressure or delivered flow", signals: /\b(?:outlet pressure|delivery pressure|fuel pressure|oil pressure|coolant flow|delivered flow|flow rate|pump output|delivers?|pumps?)\b/,
    motion: "pump rotation", input: "the loaded supply, return and control signal at the pump connector" },
  { name: "fan", pattern: "(?:(?:radiator|condenser|cooling|electric) )?fan",
    response: "fan rotation or speed", effect: "airflow through the fan’s intended path", signals: /\b(?:rotat\w*|spins?|spun|turns?|turned|runs?|ran|rpm|speed|stationary|stayed still)\b/,
    motion: "fan rotation", input: "the loaded supply, return and control signal at the fan connector" },
  { name: "door", pattern: "(?:(?:blend|mode|air mix|recirculation|temperature) door|(?:air|intake) flap)(?: actuator)?",
    response: "travel or position of the door or flap itself", effect: "airflow at the selected outlet", signals: /\b(?:opens?|opened|closes?|closed|travel|motion|movement|moves?|moved|position|stayed still)\b/,
    motion: "travel of the door or flap itself", input: "the actuator’s delivered control signal and supply under load" },
  { name: "valve", pattern: "(?:(?:purge|bypass|egr|coolant|boost-control|oil-control) )?(?:valve|solenoid)",
    response: "valve travel or the controlled pressure or flow", effect: "pressure or flow in the controlled path", signals: /\b(?:opens?|opened|closes?|closed|travel|motion|movement|moves?|moved|position|flow|pressure)\b/,
    motion: "travel of the valve mechanism", input: "the delivered control signal and coil current at the component" },
  { name: "actuator", pattern: "(?:(?:leveling|levelling|wastegate|turbo|shutter|throttle) )?actuator",
    response: "actual travel or position at the driven mechanism", effect: "the measured output at the driven mechanism", signals: /\b(?:opens?|opened|closes?|closed|travel|motion|movement|moves?|moved|position|stayed still)\b/,
    motion: "actual travel or position at the driven mechanism", input: "the actuation input at the component under load" },
] as const;

type Profile = typeof profiles[number];
type Component = { id: string; profile: Profile };
type Source = { turn: number; start: number; end: number };
type ScopedStatement = { text: string; source: Source };
type Kind = "request" | "drive" | "response" | "motion" | "effect" | "feedback";
type Observation = {
  kind: Kind; component: string; source: Source;
  conditions?: Record<string, string>; event?: string; concurrent: boolean;
};

const componentPattern = new RegExp(
  "\\b(?:((?:(?:left|right|front|rear) )+))?(" + profiles.map(profile => profile.pattern).join("|") + ")(?: (#[0-9]+))?\\b", "g",
);
const matchers = profiles.map(profile => ({profile, pattern: new RegExp("^(?:" + profile.pattern + ")$")}));
const components = (text: string): Component[] => [...text.matchAll(componentPattern)].flatMap(([, side, noun, number]) => {
  const profile = matchers.find(item => item.pattern.test(noun))?.profile;
  return profile ? [{profile, id: ((side ?? "") + noun.replace(/^(?:electric |cooling )(?=fan$)/, "").replace(/ actuator$/, "") +
    (number ? " " + number : "")).trim()}] : [];
});
const requested = /\b(?:commanded|requested|commands|requests)\b|\b(?:scanner|scan tool|controller|display|pid)\b[^.!?;]*\b(?:command|setpoint|desired (?:state|position|speed))\b/;
const unobserved = /\b(?:not (?:command(?:ed)?|request(?:ed)?|measured|checked|recorded|logged|observed|tested|captured|known)|never (?:command(?:ed)?|request(?:ed)?|measured|checked|recorded|logged|observed)|no (?:command|measurement|reading|record|test|independent observation)|wasn't (?:measured|logged|recorded)|unmeasured|unverified|unknown)\b/;
const feedback = /\b(?:scanner|scan tool|display|screen|pid|setpoint|feedback channel|command status)\b/;
const independent = /\b(?:independent (?:measurement|observation|gauge|instrument|video|camera)|physically (?:measured|observed)|directly (?:measured|observed|visible)|external (?:gauge|meter|camera))\b/;
const observed = /\b(?:measured|observed|recorded|read|checked|confirmed|showed|watched|saw)\b/;
const physical = /\b(?:(?:did|does) not )?(?:spun|spin|rotated|rotate|turned|turn|ran|run|moved|move|opened|open|closed|close)\b|\b(?:stayed|remained) (?:still|stationary|closed|open)\b/;
const drive = /\b(?:coil current|terminal voltage|loaded supply|supply and ground|control waveform|drive signal|voltage and ground|electrical drive|actuation signal)\b/;
const inputLocation = /\b(?:coil current|terminal voltage|at (?:the )?(?:connector|terminals)|at (?:the )?(?:[a-z-]+ ){1,4}(?:connector|terminals)|through (?:the )?(?:[a-z-]+ ){0,4}(?:pump|motor|coil|solenoid|actuator))\b/;
const movement = /\b(?:rotat\w*|spins?|spun|turns?|turned|rotor speed|impeller speed|rpm|travel|motion|movement|moves?|moved|opens?|opened|closes?|closed|stationary|stayed still)\b/;
const effect = /\b(?:deliver(?:ed|y|s)?|flow|airflow|pressure|pumping)\b/;
const separateEpisode = /\b(?:later|yesterday|separate clock|different clock|after that)\b/;
const episode = /\b(?:during |in |on )?(first|second|third|previous|initial|repeat|another|different|separate) (?:run|test|sweep|cycle|event)\b/;
const simultaneous = /\b(?:same (?:run|test|event|sweep|cycle|capture)|simultaneous(?:ly)?|while (?:it was |being )?commanded|during (?:the |that )?command|at the same time|time[- ]aligned)\b/;

function snippets(turns: readonly string[]) {
  const reports: ScopedStatement[] = [];
  const questions: ScopedStatement[] = [];
  for (const [turn, raw] of turns.entries()) {
    for (const statement of locatedWorkshopReport(raw)) {
      if (statement.role !== "observation" && statement.role !== "question") continue;
      const entry = {text: statement.text, source: {turn, start: statement.start, end: statement.end}};
      if (statement.role === "question") questions.push(entry);
      else reports.push(entry);
    }
  }
  return {reports, questions};
}

function observations(turns: readonly string[], reports: ScopedStatement[]) {
  const typed = workshopObservations(turns).facts;
  return reports.flatMap(({text, source}) => {
    if (unobserved.test(text) || /\b(?:expected|hypothetical|assumed|supposed to|intended to)\b/.test(text)) return [];
    const identified = new Map(components(text).map(component => [component.id, component]));
    if (identified.size !== 1) return [];
    const [component] = identified.values();
    const typedFact = typed.find(fact => fact.source.turn === source.turn && fact.source.start === source.start);
    const mainClause = text.replace(/\b(?:while|when|during) (?:it was |being |the )?command(?:ed)?\b[^,;]*/g, "");
    const explicitRequest = typedFact?.test === "command" ? typedFact.status === "observed" : requested.test(mainClause);
    const conditions = operatingConditions(text.replace(/\b(?:(?:did|does) not|never) (?=(?:move|spin|run|turn|rotate|open|close)\b)/g, ""));
    const scope = {component: component.id, source, conditions, event:episode.exec(text)?.[1] ?? (separateEpisode.test(text) ? "separate" : undefined), concurrent:simultaneous.test(text)};
    const evidence: Observation[] = [];
    const reportedDrive = drive.test(text) && inputLocation.test(text) && observed.test(text) &&
      (!feedback.test(text) || independent.test(text));
    const directlySeen = (!feedback.test(text) || independent.test(text)) &&
      (independent.test(text) || typedFact?.test === "motion" || (!explicitRequest && (observed.test(text) || physical.test(text))));
    const moved = directlySeen && (typedFact?.test === "motion" || movement.test(text));
    const output = directlySeen && component.profile.signals.test(text) &&
      (component.profile.name !== "pump" || effect.test(text)) &&
      (!reportedDrive || /\b(?:outlet|delivered|flow|actual travel|rotation)\b/.test(text));
    if (explicitRequest) evidence.push({...scope, kind:"request"});
    if (reportedDrive) evidence.push({...scope, kind:"drive"});
    const delivered = directlySeen && effect.test(text) && !reportedDrive;
    if (moved) evidence.push({...scope, kind:"motion"});
    if (output) evidence.push({...scope, kind:"response"});
    if (delivered) evidence.push({...scope, kind:"effect"});
    if (!moved && !output && !delivered && feedback.test(text) && /\b(?:feedback|position|speed|state|shows?|displayed|reports?)\b/.test(text)) evidence.push({...scope, kind:"feedback"});
    return evidence;
  });
}

function sameEpisode(command: Observation, other: Observation) {
  if (command.component !== other.component) return "different component";
  if (command.conditions && Object.entries(command.conditions).some(([axis, value]) =>
      other.conditions?.[axis] && other.conditions[axis] !== value)) return "different operating condition";
  if (command.event && other.event && command.event === other.event &&
      !/^(?:another|different|separate)$/.test(other.event)) return "matched";
  if ((command.event && other.event) || /^(?:previous|repeat|another|different|separate)$/.test(other.event ?? ""))
    return "different test";
  if (command.source.turn === other.source.turn && command.source.start === other.source.start || other.concurrent) return "matched";
  return "unconfirmed test pairing";
}

export function comparableActuationEvidence(turns: readonly string[]) {
  const latest = turns.at(-1);
  if (!latest || turns.length > 8 || turns.join(" ").length > 2800) return;
  const { reports, questions } = snippets(turns);
  const question = questions.filter(item => item.source.turn === turns.length - 1)
    .map(item => item.text).join(" ");
  if (!question || /\b(?:safe|drive home|drive it|tow|smoke|fire|injur\w*|high[- ]voltage|procedure|jumper|bypass|replace)\b/i.test(latest)) return;
  const evidence = observations(turns, reports);
  const commands = evidence.filter(item => item.kind === "request");
  if (commands.length !== 1) return;
  const [command] = commands;
  const named = components(question);
  const reportedComponents = reports.flatMap(report => components(report.text));
  const target = reportedComponents.find(component => component.id === command.component);
  if (named.some(item => item.id !== command.component &&
      (item.id !== item.profile.name || item.profile !== target?.profile || reportedComponents.some(component =>
        component.profile === item.profile && component.id !== command.component)))) return;
  const textAt = (item: Observation) => reports.find(({ source }) => source.turn === item.source.turn &&
    source.start === item.source.start)?.text ?? "";
  const paired = evidence.filter(item => {
    if (item.kind === "request") return false;
    const linkedToRequest = /\b(?:immediately |just )?after (?:that|this|the) (?:same )?(?:command|request)\b/.test(textAt(item));
    const placement = linkedToRequest && !command.event && (!item.event || item.event === "separate")
      ? { ...item, event: undefined, concurrent: true } : item;
    return sameEpisode(command, placement) === "matched";
  });
  return {
    question,
    component: command.component,
    motion: paired.filter(item => item.kind === "motion").map(textAt),
    feedback: paired.filter(item => item.kind === "feedback").map(textAt),
  };
}

export function actuationEvidenceGap(turns: readonly string[]) {
  const latest = turns.at(-1);
  const report = turns.join(" ");
  if (!latest || turns.length > 8 || report.length > 2800 || !requested.test(report.toLowerCase()) ||
      /\b(?:safe|drive home|drive it|tow|smoke|fire|injur\w*|high[- ]voltage|how do i|procedure|jumper|bypass the)\b/i.test(latest)) return;
  const {reports, questions} = snippets(turns);
  const ask = questions.filter(question => question.source.turn === turns.length - 1).map(question => question.text).join(" ");
  if (!ask || !/\b(?:confirm|establish|prove|verify|tell|show|mean|enough|know|infer|conclude|evidence|actually|next check)\b/.test(ask) ||
      /\b(?:calculate|convert|how (?:many|much)|which (?:pin|wire)|replace|part number|cost|refrigerant charge)\b/.test(ask)) return;
  const observedFacts = observations(turns, reports);
  const requests = observedFacts.filter(fact => fact.kind === "request");
  const targets = new Map(components(ask).map(component => [component.id, component]));
  if (targets.size > 1) return;
  const namedTarget = [...targets.values()][0];
  const reportedComponents = reports.flatMap(report => components(report.text));
  const applicable = namedTarget ? requests.filter(request => request.component === namedTarget.id ||
    namedTarget.id === namedTarget.profile.name &&
    reportedComponents.some(component => component.id === request.component && component.profile === namedTarget.profile)) : requests;
  if (applicable.length !== 1) return;
  const command = applicable[0];
  const target = reportedComponents.find(component => component.id === command.component);
  if (!target) return;
  const causal = /\b(?:cause|failed|failure|defective|bad|at fault|faulty|isolate|condemn)\b/.test(ask);
  const asksDrive = /\b(?:received|reached|getting|got|delivered|at the (?:component|connector)|presence of)\b/.test(ask) &&
    /\b(?:power|signal|current|voltage|drive|command)\b/.test(ask);
  const asksMotion = /\b(?:mov\w*|trav\w*|open\w*|clos\w*|spun|spin\w*|rotat\w*)\b/.test(ask);
  if (!causal && !asksDrive && !asksMotion && !target.profile.signals.test(ask) && !effect.test(ask) &&
      !/\b(?:worked|works|working|operat\w*|respond\w*|response|actuat\w*|follow\w*|function\w*|delivery)\b/.test(ask)) return;
  const response = effect.test(ask) ? "effect" : asksMotion ? "motion" : "response";
  const required: Kind[] = causal ? ["drive", response] : asksDrive ? ["drive"] : [response];
  const candidates = observedFacts.filter(item => item.kind !== "request").map(item => ({...item, comparison:sameEpisode(command, item)}));
  const missing = required.filter(kind => !candidates.some(item => item.kind === kind && item.comparison === "matched"));
  if (!missing.length) return;
  const checks = missing.map(kind => kind === "drive" ? target.profile.input :
    kind === "motion" ? target.profile.motion : kind === "effect" ? target.profile.effect : target.profile.response);
  const scope = Object.values(command.conditions ?? {}).join(", ");
  const observed = candidates.find(item => required.includes(item.kind) && item.comparison !== "matched");
  const detail = "For the " + target.id + ", obtain " + checks.join(" and ") +
    " during the same commanded event" + (scope ? " (" + scope + ")" : "") + ". " +
    (observed ? "The reported observation is scoped to " + (observed.comparison === "unconfirmed test pairing" ?
      "an unconfirmed test event" : "a " + observed.comparison) + ". " : "") +
    (candidates.some(item => item.kind === "feedback") ? "Use an independent observation to verify the displayed feedback. " : "") +
    "The reported command establishes the request.";
  return {
    title: "Verify the " + target.id + (asksDrive ? " actuation input" : " response"),
    detail, status:"MISSING_EVIDENCE" as const, calculations: [],
    request: {kind:"ACTUATION_EVIDENCE_GAP", component:target.id, objective:causal ? "attribution" : asksDrive ? "delivered_actuation" : "physical_response",
      command, candidates, obligations:missing.map((kind, index) => ({kind, measurement:checks[index]}))},
  };
}
