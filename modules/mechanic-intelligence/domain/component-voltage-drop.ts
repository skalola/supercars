import type { ConsumerGuidance } from "./consumer-guidance";
import { loadedPathPrinciple } from "./circuit-principle";
import { voltagePattern, voltsFromReading } from "./voltage-reading";

type Component = "relay" | "switch" | "fuse";
type Side = "input" | "output";
type Sample = { input?: number; output?: number; reference?: string; simultaneous: boolean; loaded: boolean };

const source = loadedPathPrinciple.source;
const sources = [{ label: source.title, href: source.href }];
const questionShape = /^(?:what(?: is| was|['’]s) the (?:signed )?(?:voltage )?(?:drop|loss)|how much voltage (?:is|was) (?:lost|dropped)|which (?:additional|other) reading(?: to the same reference)? (?:determines|establishes) (?:the )?voltage drop) across (?:the |this )?(?:closed )?(relay|switch|fuse)(?: contacts| terminals)?\?$/i;
const loadName = "(?:(?:rear|front|cabin|heater|radiator|cooling|electric|fuel|washer|wiper) )*(?:blower|fan|pump|motor|wipers|horn)";
const running = new RegExp(`^(?:(?:the|my|our) (${loadName}) (?:is|was) (?:running|operating|drawing current|sounding)(?: while (?:i|we) (?:measure|measured))?[.,] |with (?:the )?(${loadName}) (?:running|operating|drawing current|sounding), |under (?:(?:a )?steady |the specified )?load[.,] )`, "i");
const reference = "(?:(?:battery negative|negative battery|chassis ground)(?: post| terminal)?|(?:same|common) (?:reference|ground point))";
const beforeReference = new RegExp(`^(?:both )?(?:relative|referenced) to (?:the )?(${reference})[.,]? `, "i");
const meterReference = new RegExp(`^(?:the )?(?:black|negative) (?:meter )?(?:lead|probe) (?:stays|stayed|remains|remained|is|was) on (?:the )?(${reference})[.,] `, "i");
const commonLead = new RegExp(`^(?:the |my |our )?(?:meter common|common lead|com lead|black lead) (?:is |was )?(?:clipped|connected) to (?:the )?(${reference})[.,] `, "i");
const sharedCapture = new RegExp(`^both (?:probes|voltages|channels|readings) (?:were |are )?(?:sampled|captured|measured) simultaneously (?:against|relative to) (?:the )?(${reference})[.,] `, "i");
const afterReference = new RegExp(`,? (?:both |each )?(?:measured )?(?:relative|referenced) to (?:the )?(${reference})$`, "i");
const beforeTime = /^(?:simultaneous (?:readings|voltages)(?: (?:are|were))?[:,]? |(?:(?:at|across) the same instant|simultaneously),? )/i;
const afterTime = /,? (?:at the same (?:instant|time)|simultaneously)$/i;
const endpoint = /^(?:(?:the|its) )?(?:(relay|switch|fuse) )?((?:(?:power|supply) )?input|(?:switched )?output|line side|load side|upstream terminal|downstream terminal)(?: terminal| pin| contact)?$/i;
const measurement = voltagePattern.source;
const labelFirst = new RegExp(`^(.+?)\\s*(?:reads?|measures?|measured|is|was|at|[:=])\\s*(${measurement})$`, "i");
const valueFirst = new RegExp(`^(${measurement}) (?:at|on) (.+)$`, "i");
const directional = new RegExp(`^(${measurement}) (going in(?:to)?|coming out(?: of)?|entering|leaving)(?: (?:the |its |this )?(relay|switch|fuse))?$`, "i");
const bareValue = new RegExp(`^${measurement}$`, "i");

function volts(value: string) {
  // The public interpreter covers conventional low-voltage accessories.
  if (/MV\b/.test(value)) return;
  const number = voltsFromReading(value);
  if (Number.isFinite(number) && Math.abs(number) <= 18) return number;
}

function terminalReading(clause: string, component: Component, load?: string) {
  const direction = directional.exec(clause);
  if (direction) {
    const [, reading, path, name] = direction;
    const value = volts(reading);
    if (value === undefined || (name && name.toLowerCase() !== component)) return;
    const side: Side = /^(?:going|entering)/i.test(path) ? "input" : "output";
    return { side, value, named: Boolean(name) };
  }
  const forward = labelFirst.exec(clause);
  const reverse = valueFirst.exec(clause);
  let rawLabel = forward?.[1] ?? reverse?.[2];
  const rawValue = forward?.[2] ?? reverse?.[1];
  if (!rawLabel || !rawValue) return;
  const sideOf = /^(?:the )?(supply|line|load|switched) side of (?:its|the) (?:closed )?(relay|switch|fuse)(?: contacts| terminals)?$/i.exec(rawLabel);
  if (sideOf) rawLabel = `${sideOf[2]} ${/supply|line/i.test(sideOf[1]) ? "input" : "output"}`;
  if (load && rawLabel.toLowerCase().replace(/^the /, "") === load.toLowerCase() + " side") rawLabel = "load side";
  const label = endpoint.exec(rawLabel);
  if (!label || (label[1] && label[1].toLowerCase() !== component)) return;
  const side: Side = /input|line side|upstream/i.test(label[2]) ? "input" : "output";
  const value = volts(rawValue);
  if (value !== undefined) return { side, value, named: Boolean(label[1]) };
}

function readSample(report: string, component: Component): Sample | undefined {
  const sample: Sample = { loaded: false, simultaneous: false };
  let body = report, load: string | undefined;
  // Peel conditions only from the ends of the measurement record. A phrase
  // embedded in one terminal label cannot establish a condition for both.
  let changed: string;
  do {
    changed = body;
    const operating = running.exec(body);
    if (operating) {
      if (sample.loaded) return;
      sample.loaded = true;
      load = operating[1] ?? operating[2];
      body = body.slice(operating[0].length);
    }
    for (const pattern of [beforeTime, afterTime]) {
      if (!pattern.test(body)) continue;
      sample.simultaneous = true;
      body = body.replace(pattern, "");
    }
    for (const pattern of [beforeReference, afterReference, meterReference, commonLead, sharedCapture]) {
      const match = pattern.exec(body);
      if (!match) continue;
      if (sample.reference) return;
      if (pattern === afterReference && / and |, /i.test(body.slice(0, match.index))
        && !/\b(?:both|each)\b/i.test(match[0])) return;
      if (pattern === sharedCapture) sample.simultaneous = true;
      sample.reference = match[1].toLowerCase();
      body = body.replace(pattern, "");
    }
  } while (body !== changed);
  body = body.replace(/^(?:i|we) (?:get|got|see|saw|read|measured|recorded) /i, "");
  let named = false;
  for (const clause of body.split(/,? and |, |\.\s+|;\s*/i)) {
    const reading = terminalReading(clause, component, load);
    if (!reading || sample[reading.side] !== undefined) return;
    sample[reading.side] = reading.value;
    named ||= reading.named;
  }
  if (named) return sample;
}

function clarify(detail: string, question: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Confirm the component voltage drop", detail, question, sources };
}

export function componentVoltageDrop(report: string, question: string, updates: readonly string[] = []): ConsumerGuidance | undefined {
  // Resolve "those contacts" only when the report names a single component type.
  const refersToContacts = /^how (?:many volts|much voltage) (?:are|is|were|was) (?:being )?(?:lost|dropped) (?:in|across) (?:those|the|these) contacts\?$/i.test(question);
  const names = new Set(report.toLowerCase().match(/\b(?:relay|switch|fuse)\b/g));
  const inferred = refersToContacts && names.size === 1 ? [...names][0] : undefined;
  const spoken = /^how (?:much(?: voltage)?|many volts) (?:does|did) (?:the |this )?(relay|switch|fuse) (?:lose|drop)\?$/i.exec(question);
  const component = ((questionShape.exec(question)?.[1] ?? spoken?.[1])?.toLowerCase() ?? inferred) as Component | undefined;
  if (!component) return;
  let sample = readSample(report, component);
  const reset = () => clarify(`The readings must span the input and output of the same ${component}.`,
    `What did both ${component} terminals read against one reference at the same instant while the load was operating?`);
  for (const update of updates) {
    if (update.includes("?")) return;
    const reply = update.trim().replace(/[.!]$/, "");
    // A complete replacement capture supplies its own conditions. It never
    // inherits the original terminals, reference or timing.
    const replacement = readSample(reply, component);
    if (replacement?.input !== undefined && replacement.output !== undefined) {
      sample = replacement;
      continue;
    }
    if (!sample) return reset();
    if (sample.input !== undefined && sample.output !== undefined && sample.loaded && sample.reference && sample.simultaneous) return;
    const missing = sample.input === undefined ? "input" : sample.output === undefined ? "output" : undefined;
    // A value alone answers the specific request for the original loaded
    // sample. A later reading or one with a different reference cannot do so.
    if (missing && sample.loaded && sample.reference) {
      let statement = reply.replace(/^(?:in|from) (?:that|the) same sample, /i, "");
      const ref = afterReference.exec(statement);
      if (ref) {
        if (ref[1].toLowerCase() !== sample.reference) return reset();
        statement = statement.slice(0, ref.index);
      }
      const reading = terminalReading(statement, component);
      const value = bareValue.test(statement) ? volts(statement) : reading?.side === missing ? reading.value : undefined;
      if (value === undefined) return reset();
      sample[missing] = value;
      sample.simultaneous = true;
    } else if (!missing && !sample.loaded && sample.reference && /^(?:yes|the load was operating)$/i.test(reply)) {
      sample.loaded = true;
    } else if (!missing && sample.loaded && !sample.reference) {
      const shared = new RegExp(`^(?:both (?:relative|referenced) to )?(?:the )?(${reference})$`, "i").exec(reply);
      if (!shared) return reset();
      sample.reference = shared[1].toLowerCase();
    } else if (!missing && sample.loaded && sample.reference && !sample.simultaneous
      && /^(?:yes|(?:both (?:readings|voltages) were (?:captured |taken )?)(?:simultaneous|simultaneously|at the same instant)(?: under the same load)?)$/i.test(reply)) {
      sample.simultaneous = true;
    } else return reset();
  }
  if (!sample) return reset();
  if (sample.input === undefined || sample.output === undefined) {
    const side = sample.input === undefined ? "power input" : component === "relay" ? "switched output" : "output terminal";
    if (!sample.reference || !sample.loaded) return reset();
    const point = /^(?:same|common) /.test(sample.reference) ? "the same reference point" : sample.reference;
    return clarify(`Only the ${sample.input === undefined ? "output" : "input"} voltage is recorded.`,
      `What was the ${component} ${side} voltage relative to ${point} at the same instant under that load?`);
  }
  if (!sample.loaded && !sample.reference) return reset();
  if (!sample.loaded) return clarify("The two terminal readings are available.", "Was the load operating when the two readings were taken?");
  if (!sample.reference) return clarify("The two terminal readings are available.", "Which common reference point was used for both readings?");
  if (!sample.simultaneous) return clarify("Both terminal voltages are available from the same reference.", "Were both readings captured at the same instant under that load?");
  const difference = Number((sample.input - sample.output).toPrecision(12));
  return { urgency: "UNDETERMINED", title: `Signed ${component} drop: ${difference} V`, equivalentAnswers: [`${difference} V`],
    detail: `From the ${component} input to its output, ${sample.input} V minus ${sample.output} V gives ${difference} V under the reported load.`, sources };
}
