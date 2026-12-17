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
  { name: "valve", pattern: "(?:(?:exhaust|air|coolant|fluid) )?(?:(?:purge|bypass|egr|coolant|boost-control|oil-control) )?(?:valve|solenoid|diverter)",
    response: "valve travel or the controlled pressure or flow", effect: "pressure or flow in the controlled path", signals: /\b(?:opens?|opened|closes?|closed|travel|motion|movement|moves?|moved|position|flow|pressure)\b/,
    motion: "travel of the valve mechanism", input: "the delivered control signal and coil current at the component" },
  { name: "actuator", pattern: "(?:(?:leveling|levelling|wastegate|turbo|shutter|throttle) )?actuator|(?:shift|positioning|adjustment) motor",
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
const requested = /\b(?:commanded|requested|commands|requests|command (?:stepped|changed|switched|rose|fell))\b|\b(?:scanner|scan[- ]tool|controller|display|pid)\b[^.!?;]*\b(?:command|setpoint|desired (?:state|position|speed))\b/;
const reportedActuationEvent = /\b(?:was|were) (?:run|exercised|cycled|actuated) (?:on|in|during|under)\b[^.;!?]{0,65}\b(?:bench|fixture|test|rig)\b/;
const reportedTarget = /\b(?:desired|requested|target) (?:position|angle|travel|speed)\b/;
const requestRelativeClause = /\b(?:command|request|instruction) (?:that|which) (?:told|asked|directed|instructed)\b[^.;!?]{0,75}\bto\b/;
const reportedRequestEvent = /\b(?:during|on) (?:a|one|the|that|this) (?:[a-z-]+ )?command to\b|\b(?:instruction|request|command) (?:was )?(?:changed|stepped|switched|set) to \d+(?:\.\d+)?\s*(?:percent|%|degrees?|mm)(?=\s|[,.;!?]|$)|\b(?:sent|issued|gave) (?:an? |the )?(?:command|request) to\b/;
const unobserved = /\b(?:not (?:command(?:ed)?|request(?:ed)?|measured|checked|recorded|logged|observed|tested|captured|known)|never (?:command(?:ed)?|request(?:ed)?|measured|checked|recorded|logged|observed)|no (?:command|measurement|reading|record|test|independent observation)|wasn't (?:measured|logged|recorded)|unmeasured|unverified|unknown)\b/;
const feedback = /\b(?:scanner|scan[- ]tool|scan readout|display|screen|handset|readout|readback|pid|setpoint|feedback|position (?:channel|trace|telemetry|readout)|(?:reported|indicated|logged) (?:position|travel|angle)|command status|reported target)\b/;
const witness = /\b(?:witness marks?|(?:reference|paint|alignment) (?:marks?|line) in (?:the )?(?:video|footage|recording)|(?:video|footage|camera) (?:shows?|showed|captures?|captured)|mechanical pointer|physical indicator|travel indicator|position marker|(?:fixed|external|side|high[- ]speed) camera|(?:i|we|technician|operator|observer) (?:saw|watched|could see)|(?:mechanical |external |calibrated )?(?:scale|ruler) (?:next to|by|beside|against))\b/;
const independent = /\b(?:independent (?:measurement|observation|gauge|instrument|video|camera)|physically (?:measured|observed)|directly (?:measured|observed|visible)|external (?:gauge|meter|camera))\b/;
const observed = /\b(?:measured|observed|recorded|read|checked|confirmed|showed|watched|saw)\b/;
const physical = /\b(?:(?:did|does) not )?(?:spun|spin|rotated|rotate|turned|turn|ran|run|moved|move|opened|open|closed|close)\b|\b(?:stayed|remained) (?:still|stationary|closed|open)\b/;
const drive = /\b(?:coil current|terminal voltage|loaded supply|supply and ground|control waveform|drive signal|voltage and ground|electrical drive|actuation signal)\b/;
const inputLocation = /\b(?:coil current|terminal voltage|at (?:the )?(?:connector|terminals)|at (?:the )?(?:[a-z-]+ ){1,4}(?:connector|terminals)|through (?:the )?(?:[a-z-]+ ){0,4}(?:pump|motor|coil|solenoid|actuator))\b/;
const movement = /\b(?:rotat\w*|spins?|spun|turns?|turned|rotor speed|impeller speed|rpm|travel|motion|movement|moves?|moved|opens?|opened|closes?|closed|stationary|stayed still)\b/;
const effect = /\b(?:deliver(?:ed|y|s)?|flow|airflow|pressure|pumping)\b/;
const separateEpisode = /\b(?:later|yesterday|separate clock|different clock|after that)\b/;
const episode = /\b(?:during |in |on )?(first|second|third|previous|initial|repeat|another|different|separate) (?:run|test|sweep|cycle|event)\b/;
const simultaneous = /\b(?:same (?:run|test|event|sweep|cycle|capture|step|clock)|simultaneous(?:ly)?|synchroni[sz]ed|while (?:it was |being )?commanded|during (?:the |that )?command|(?:for|throughout) (?:the |that )?(?:full|entire|same) command|throughout (?:that(?: same)?|the same) (?:stroke|travel|movement|lift|sweep)|at the same time|time[- ]aligned)\b/;
const relativeToCommand = /\b(?:during|throughout|after|for|in response to|with) (?:that|this|the same|the) (?:single |initial )?(?:command|request|attempt|operation)\b/;
const markerRemains = /\b(?:remains?|stays?|stayed|remained|held|reads?|points?|never left|never shifted|(?:did(?: not|n't|n’t)|never) (?:budge|budged)|(?:full|complete) lift|complete(?:d|s)? (?:its )?(?:normal |full )?stroke|(?:reached|went to) (?:the |its )?(?:physical )?(?:stop|end of travel))\b/;
const measuredPositionAbsent = /\b(?:measured|actual)[- ](?:position|travel|angle|movement)\b[^.;!?]{0,35}\b(?:blank|empty|missing|unrecorded|not (?:recorded|logged|captured|measured)|wasn't (?:recorded|logged|captured))\b|\b(?:no|neither) (?:measured|actual) (?:[a-z-]+ ){0,2}(?:angle|position|travel|motion|movement)\b/;
const physicalWitnessAbsent = /\b(?:(?:no one|nobody) (?:watched|observed|checked|saw)|no (?:visual|video|camera|independent|physical) (?:record|evidence|observation|log|footage)|(?:no|without) (?:a )?(?:physical|independent) (?:travel|position|motion|movement) (?:record|reading|measurement)|nor (?:an? )?(?:independent |physical )?(?:visual|video|camera) (?:observation|record|evidence))\b/;

function recordedEvent(text: string) {
  const labels = [...new Set([...text.matchAll(/\b(run|test|capture|cycle|step)\s+(?:id\s+)?(?:#\s*)?(\d+[a-z]?|[a-z]\d+)(?![\w.%]|\s+(?:v|mv|rpm|mph|kph|hz|khz|mm|degrees|percent|seconds?)\b)/g)]
    .map(match => match[1] + ":" + match[2]))];
  return labels.length === 1 ? labels[0] : labels.length ? "separate" : undefined;
}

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

function observations(turns: readonly string[], reports: ScopedStatement[], linkSameTurn = false) {
  const typed = workshopObservations(turns).facts;
  const comparisonRequest = (text: string) => linkSameTurn && (reportedActuationEvent.test(text) || reportedRequestEvent.test(text) || requestRelativeClause.test(text) ||
    reportedTarget.test(text) && /\b(?:controller|command|request|test (?:log|sheet))\b/.test(text));
  const commandReports = linkSameTurn
    ? reports.filter(report => (requested.test(report.text) || comparisonRequest(report.text)) && !unobserved.test(report.text)) : [];
  const reportedComponents = linkSameTurn
    ? new Map(reports.flatMap(report => components(report.text)).map(component => [component.id, component])) : new Map<string, Component>();
  const anonymous: Component = { id: "commanded mechanism", profile: profiles[4] };
  return reports.flatMap(({text, source}) => {
    if (unobserved.test(text) || /\b(?:expected|hypothetical|assumed|supposed to|intended to)\b/.test(text)) return [];
    const localReports = linkSameTurn ? reports.filter(report => report.source.turn === source.turn) : [];
    const localNames = localReports.flatMap(report => components(report.text));
    const canonical = (component: Component) => {
      if (component.id !== component.profile.name) return component;
      const specific = new Map(localNames.filter(other => other.profile === component.profile && other.id !== component.id)
        .map(other => [other.id, other]));
      return specific.size === 1 ? [...specific.values()][0] : component;
    };
    const named = components(text).map(canonical);
    // A physical witness or scanner report can omit the component name in
    // the same report turn. Bind it only when that turn names a single target.
    const roleMentioned = witness.test(text) || feedback.test(text);
    const linkedReport = roleMentioned && localReports.find(report => report.source.start !== source.start &&
      (relativeToCommand.test(report.text) || simultaneous.test(report.text)) &&
      Math.abs(report.source.start - source.start) <= 240 &&
      (witness.test(text) && feedback.test(report.text) || feedback.test(text) && witness.test(report.text)) &&
      /\b(?:but|whereas|yet|while)\b/i.test(turns[source.turn].slice(
        Math.min(source.end, report.source.end), Math.max(source.start, report.source.start),
      )));
    const eventId = linkSameTurn ? recordedEvent(text) : undefined;
    const linkedToOnlyCommand = commandReports.length === 1 &&
      (commandReports[0].source.turn === source.turn || simultaneous.test(text) || relativeToCommand.test(text) || Boolean(linkedReport) ||
        Boolean(eventId && eventId !== "separate" && eventId === recordedEvent(commandReports[0].text)));
    const feedbackTarget = /\b([a-z-]+) position channel\b/.exec(text)?.[1];
    const anonymousTargetMatches = !feedbackTarget || feedbackTarget === "the" || feedbackTarget === "its" ||
      Boolean(commandReports[0]?.text.split(/[^a-z-]+/).includes(feedbackTarget));
    const contextual = linkSameTurn && !named.length && (roleMentioned || requested.test(text) || comparisonRequest(text)) &&
      !/\b(?:another|separate|unrelated)\s+[a-z]|\bdifferent (?:assembly|vehicle|motor|valve|actuator|component|test|run|system|unit)\b/.test(text)
      ? (localNames.length ? localNames.map(canonical) : linkedToOnlyCommand && reportedComponents.size <= 1
        ? (reportedComponents.size ? [...reportedComponents.values()] : anonymousTargetMatches ? [anonymous] : []) : []) : [];
    const identified = new Map([...named, ...contextual].map(component => [component.id, component]));
    if (identified.size !== 1) return [];
    const [component] = identified.values();
    const typedFact = typed.find(fact => fact.source.turn === source.turn && fact.source.start === source.start);
    const mainClause = text.replace(/\b(?:while|when|during) (?:it was |being |the )?command(?:ed)?\b[^,;]*/g, "");
    const explicitRequest = comparisonRequest(mainClause) ||
      (typedFact?.test === "command" ? typedFact.status === "observed" : requested.test(mainClause));
    const conditions = operatingConditions(text.replace(/\b(?:(?:did|does) not|never) (?=(?:move|spin|run|turn|rotate|open|close)\b)/g, ""));
    const scope = {component: component.id, source, conditions,
      event: eventId ?? episode.exec(text)?.[1] ?? (separateEpisode.test(text) ? "separate" : undefined),
      concurrent:simultaneous.test(text) || linkSameTurn && (relativeToCommand.test(text) || Boolean(linkedReport) || (localNames.length > 0 || linkedToOnlyCommand) &&
        (contextual.length > 0 || /\b(?:same|this|that) (?:valve|actuator|motor|component)\b/.test(text)) &&
        /\b(?:still|remains?|remained|continues?|stays?|stayed|never left|through (?:the |a )?hold|also|moves? to|went to|complete(?:d|s)? (?:its )?(?:normal |full )?stroke|during (?:the|that) (?:test|lift|run)|shows? \d+(?:\.\d+)? (?:percent|%) (?:travel|position))\b/.test(text))};
    const evidence: Observation[] = [];
    const reportedDrive = drive.test(text) && inputLocation.test(text) && observed.test(text) &&
      (!feedback.test(text) || independent.test(text));
    const directlySeen = (!feedback.test(text) || independent.test(text) || witness.test(text)) &&
      (independent.test(text) || witness.test(text) || typedFact?.test === "motion" || (!explicitRequest && (observed.test(text) || physical.test(text))));
    const moved = directlySeen && (typedFact?.test === "motion" || movement.test(text) ||
      witness.test(text) && markerRemains.test(text));
    const output = directlySeen && component.profile.signals.test(text) &&
      (component.profile.name !== "pump" || effect.test(text)) &&
      (!reportedDrive || /\b(?:outlet|delivered|flow|actual travel|rotation)\b/.test(text));
    if (explicitRequest) evidence.push({...scope, kind:"request"});
    if (linkSameTurn && explicitRequest &&
        (/\b(?:reported target|scan readout)\b/.test(text) ||
          feedback.test(text) && requestRelativeClause.test(text) &&
          /\b(?:went to|changed to|stayed at|showed|reported)\b/.test(text.split(requestRelativeClause)[0]) &&
          !/\b(?:earlier|previous|prior|later|different|separate) (?:command|request|instruction)\b/.test(text)))
      evidence.push({...scope, kind:"feedback"});
    if (reportedDrive) evidence.push({...scope, kind:"drive"});
    const delivered = directlySeen && effect.test(text) && !reportedDrive;
    if (moved) evidence.push({...scope, kind:"motion"});
    if (output) evidence.push({...scope, kind:"response"});
    if (delivered) evidence.push({...scope, kind:"effect"});
    if ((!linkSameTurn || !explicitRequest) && !moved && !output && !delivered && feedback.test(text) &&
        /\b(?:feedback|position|travel|speed|state|shows?|displayed|reports?|continues? to report|target)\b/.test(text) &&
        !/\b(?:blank|missing|unrecorded)\b/.test(text)) evidence.push({...scope, kind:"feedback"});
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
  const evidence = observations(turns, reports, true);
  const commands = evidence.filter(item => item.kind === "request");
  if (commands.length !== 1) return;
  const [command] = commands;
  const named = components(question);
  const reportedComponents = reports.flatMap(report => components(report.text));
  const target = reportedComponents.find(component => component.id === command.component);
  if (named.some(item => item.id !== command.component &&
      !(item.id === "actuator" && target?.profile.name === "valve" && /\b(?:replacing|replacement)\b/.test(question) &&
        !reportedComponents.some(component => component.profile.name === "actuator")) &&
      (item.id !== item.profile.name || item.profile !== target?.profile || reportedComponents.some(component =>
        component.profile === item.profile && component.id !== command.component && component.id !== item.id)))) return;
  const textAt = (item: Observation) => reports.find(({ source }) => source.turn === item.source.turn &&
    source.start === item.source.start)?.text ?? "";
  const paired = evidence.filter(item => {
    if (item.kind === "request") return false;
    const linkedToRequest = /\b(?:immediately |just )?after (?:that|this|the) (?:same )?(?:command|request)\b/.test(textAt(item));
    const placement = linkedToRequest && !command.event && (!item.event || item.event === "separate")
      ? { ...item, event: undefined, concurrent: true } : item;
    return sameEpisode(command, placement) === "matched";
  });
  const sameEventReports = reports.filter(report => (report.source.turn === command.source.turn || simultaneous.test(report.text) || relativeToCommand.test(report.text) ||
      Boolean(command.event && command.event !== "separate" && command.event === recordedEvent(report.text))) &&
    (!recordedEvent(report.text) || recordedEvent(report.text) === command.event) &&
    !/\b(?:different|another|separate|unrelated) (?:run|test|fixture|assembly|vehicle|system|unit)\b/.test(report.text));
  return {
    question,
    component: command.component,
    request: textAt(command),
    motion: paired.filter(item => item.kind === "motion").map(textAt),
    feedback: paired.filter(item => item.kind === "feedback").map(textAt),
    missingIndependentObservation: sameEventReports.some(report =>
      (/\b(?:no independent|not (?:independently )?(?:measured|observed|recorded|captured))\b/.test(report.text) &&
        /\b(?:position|travel|motion|movement)\b/.test(report.text))) ||
      (sameEventReports.some(report => measuredPositionAbsent.test(report.text)) &&
        sameEventReports.some(report => physicalWitnessAbsent.test(report.text))),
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
