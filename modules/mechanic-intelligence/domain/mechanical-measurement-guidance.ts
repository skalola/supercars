import { valveSpringGuidance } from "./valve-spring-guidance";
import { valveLashGuidance } from "./valve-lash-guidance";
import { valveMotionGuidance } from "./valve-motion-guidance";
import { cylinderSealingGuidance } from "./cylinder-sealing-guidance";
import { converterStatorGuidance } from "./converter-stator-guidance";
import { transmissionLinePressure } from "./transmission-line-pressure";
import { transmissionServiceWindow } from "./transmission-service-window";
import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanicalMeasurements } from "./mechanical-measurement-evidence";

type Method = keyof typeof mechanicalMeasurements;
type Reading = { value: number; unit: string };

const numeral = String.raw`[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)`;
const lengthUnit = String.raw`(?:mm|millimet(?:er|re)s?|inches|inch|in\.)`;
const rpm = String.raw`(?:rpm|rev\/min)`;
const connector = String.raw`\s*(?:(?:was|is|are|were|reads?|measures?|measured|at|of|equals?)\s+|[:=]\s*)?`;
const engine = String.raw`(?:engine|impeller)(?:\s+(?:speed|rpm))?`;
const turbine = String.raw`(?:turbine(?: shaft)?|transmission input shaft)(?:\s+(?:speed|rpm))?`;
function upperLimit(text: string, quantity: string, unit: string) {
  const label = `(?:${quantity} (?:upper limit|limit|maximum)|(?:maximum|max|upper limit)(?: permitted| allowed)? ${quantity})`;
  return named(text, label, unit);
}
const fmt = (value: number) => Number(value.toFixed(9)).toString();

function reading(value: string, unit: string): Reading {
  const normalized = /^m/i.test(unit) ? "mm" : /^i/i.test(unit) ? "in" : "rpm";
  return { value: Number(value.replaceAll(",", "")), unit: normalized };
}

function named(text: string, label: string, unit: string): Reading | undefined {
  const pattern = new RegExp(String.raw`\b(?:${label})${connector}(${numeral})\s*(${unit})(?![\w/])`, "gi");
  const hits = [...text.matchAll(pattern)];
  return hits.length === 1 ? reading(hits[0][1], hits[0][2]) : undefined;
}

function converterPair(text: string) {
  const pairPattern = new RegExp(String.raw`\b(engine|turbine) and (engine|turbine) (?:shaft )?speeds?${connector}(${numeral})\s*(?:${rpm}\s*)?and\s+(${numeral})\s*(${rpm})\b`, "gi");
  const pairs = [...text.matchAll(pairPattern)];
  if (pairs.length > 1) return [];
  const paired = pairs[0];
  if (paired && paired[1].toLowerCase() !== paired[2].toLowerCase()) {
    if (named(text, engine, rpm) || named(text, turbine, rpm)) return [];
    const ordered = [reading(paired[3], paired[5]), reading(paired[4], paired[5])];
    return paired[1].toLowerCase() === "engine" ? ordered : ordered.reverse();
  }
  return [named(text, engine, rpm), named(text, turbine, rpm)];
}

function sweepPair(text: string) {
  const sweepPattern = new RegExp(String.raw`\b(?:sweeps?|swept|swings?|swung|travels?|moved|readings?)\s+(?:from|between)\s+(${numeral})\s*(${lengthUnit})?\s+(?:to|and)\s+(${numeral})\s*(${lengthUnit})(?!\w)`, "gi");
  const sweeps = [...text.matchAll(sweepPattern)];
  if (sweeps.length > 1) return [];
  const sweep = sweeps[0];
  if (sweep) return [reading(sweep[1], sweep[2] ?? sweep[4]), reading(sweep[3], sweep[4])];
  return [named(text, "(?:highest|high|maximum) (?:reading|indication)", lengthUnit),
    named(text, "(?:lowest|low|minimum) (?:reading|indication)", lengthUnit)];
}

const methods = {
  converter: { subject: /\b(?:torque converter|converter clutch|tcc|converter slip)\b/,
    intent: /\b(?:slip|rpm|speeds?)\b/, name: "Converter slip", unit: rpm,
    request: "What were the engine and turbine speeds in rpm in the same scan sample, and what clutch state was commanded?",
    pair: converterPair },
  bearing: { subject: /\b(?:journal|bearing id|bearing bore)\b/, intent: /\bclearance\b/, name: "Diametral bearing clearance", unit: lengthUnit,
    request: "What are the assembled bearing inside diameter and the mating journal diameter, in the same units?",
    pair: (text: string) => [named(text, "bearing (?:id|inside diameter|bore)", lengthUnit), named(text, "(?:crank(?:shaft)? )?journal(?: od| diameter)?", lengthUnit)] },
  guide: { subject: /\b(?:guide bore|valve guide|guide[- ]clearance)\b/, intent: /\bclearance\b/, name: "Diametral guide clearance", unit: lengthUnit,
    request: "What are the guide bore and the matching valve stem diameters, in the same units?",
    pair: (text: string) => [named(text, "(?:valve )?guide (?:bore|id|inside diameter)", lengthUnit), named(text, "(?:valve )?stem(?: diameter| od)?", lengthUnit)] },
  runout: { subject: /\bflywheel\b/, intent: /\b(?:runout|total indicat(?:ed|or) (?:reading|travel))\b/, name: "Total indicated runout", unit: lengthUnit,
    request: "What were the lowest and highest indicator readings at the same location over one full revolution, including their signs and units?",
    pair: sweepPair },
} as const;

function displayAnswer(raw: string, value: string, unit: string, name: string) {
  const choices = [...raw.matchAll(/(?:^|\s)([A-D])[.)]\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(mm|rpm|inches|inch)\b(?=\s*(?:$|[A-D][.)]|\n))/gi)];
  const matching = choices.filter(choice => {
    const result = reading(choice[2], choice[3]);
    return result.unit === unit && result.value === Number(value);
  });
  return matching.length === 1 ? `${matching[0][1].toUpperCase()}) ${matching[0][2]} ${matching[0][3]}`
    : `${name}: ${value} ${unit}`;
}

export function getMechanicalMeasurementGuidance(raw: string, earlier?: string): ConsumerGuidance | undefined {
  // Choices are possible outputs. They never provide an operand, test condition or limit.
  const stem = raw.split(/(?:^|\s)A[.)]\s+(?=[\s\S]*?\sB[.)]\s)/i)[0];
  const text = stem.toLowerCase().replace(/[−–]/g, "-").replace(/\bminus\s+(?=[.\d])/g, "-")
    .replace(/\bplus\s+(?=[.\d])/g, "+");
  const sealing = cylinderSealingGuidance(text, earlier);
  if (sealing) return sealing;
  const spring = valveSpringGuidance(text, earlier);
  if (spring) return spring;
  const lash = valveLashGuidance(text, earlier);
  if (lash) return lash;
  const motion = valveMotionGuidance(text, earlier);
  if (motion) return motion;
  const pressure = transmissionLinePressure(text, earlier);
  if (pressure) return pressure;
  const stator = converterStatorGuidance(text, earlier);
  if (stator) return stator;
  const serviceWindow = transmissionServiceWindow(text);
  if (serviceWindow) return serviceWindow;
  const keys = Object.keys(methods) as Method[];
  const hits = keys.filter(id => methods[id].subject.test(text) && methods[id].intent.test(text));
  // A clarification may contain just the two readings. Reuse its subject,
  // never a numeric operand or operating condition from the earlier sample.
  if (!hits.length && earlier) {
    hits.push(...keys.filter(id => methods[id].subject.test(earlier.toLowerCase())
      && methods[id].intent.test(earlier.toLowerCase()) && methods[id].pair(text).filter(Boolean).length === 2));
  }
  if (hits.length !== 1 || !/\d/.test(text)) return undefined;
  const id = hits[0];
  const method = methods[id];
  if (!new RegExp(String.raw`(?:\d|\.)\s*${method.unit}(?![\w/])`, "i").test(text)) return undefined;
  const evidence = mechanicalMeasurements[id];
  const sources = [{ label: evidence.source.publisher + " measurement reference", href: evidence.source.url }];
  const clarify = (): ConsumerGuidance => ({ urgency: "UNDETERMINED", title: `Confirm the readings for ${method.name.toLowerCase()}`,
    detail: evidence.relationship, question: method.request, sources });
  const [left, right] = method.pair(text);
  if (/\b(?:correction|retest|instead of|should (?:read|measure)|expected to (?:be|read))\b/.test(text)) return clarify();
  if (!left || !right || left.unit !== right.unit || /\b(?:different (?:times|samples|units)|not (?:the )?(?:engine|turbine|bearing|journal|stem|guide)|later|earlier|yesterday|not simultaneous|not (?:measured |recorded )?at the same time|unsure|unconfirmed)\b/.test(text)) return clarify();
  if (!Number.isFinite(left.value) || !Number.isFinite(right.value)) return clarify();
  if (id !== "runout" && (left.value < 0 || right.value < 0)) return clarify();
  if (id === "runout" && (!/\b(?:one|a|full|complete|entire|360)[ -](?:full )?(?:flywheel )?(?:turn|rotation|revolution|sweep|degrees?)\b/.test(text)
    || /\b(?:partial|half|not a full)\b/.test(text))) return clarify();
  if ((id === "guide" || id === "bearing") && /\bradial\b/.test(text)) return {
    ...clarify(), question: "Does the specification call for a diametral clearance or a radial gap? These two diameter readings directly give the diametral clearance.",
  };

  const difference = id === "runout" ? Math.abs(left.value - right.value) : left.value - right.value;
  if ((id === "bearing" || id === "guide") && (difference < 0 || !left.value || !right.value)) return clarify();
  const value = Number(fmt(difference));
  const limit = upperLimit(text, id === "converter" ? "slip" : id === "runout" ? "runout" : "clearance", method.unit);
  const locked = /\b(?:commanded (?:fully )?(?:locked|on|applied)|lockup commanded|tcc locked)\b/.test(text)
    && !/\b(?:not|never|unlocked|released|modulated|off|transition\w*|shifting)\b/.test(text);
  const stable = /\b(?:stable gear|steady (?:gear|speed|load|cruise|throttle)|constant (?:speed|load)|same gear)\b/.test(text);
  const eligibleLimit = limit && limit.unit === left.unit && limit.value >= 0 && value >= 0
    && !/\b(?:lower|minimum|at least|target range|between limits)\b/.test(text)
    && (id !== "converter" || (locked && stable)) ? limit : undefined;
  const excess = eligibleLimit ? Number(fmt(value - eligibleLimit.value)) : undefined;
  const asksExcess = /\b(?:how (?:far|much) (?:above|over)|by how much .*exceed)\b/.test(text);
  const answer = asksExcess && excess !== undefined ? Math.max(0, excess) : value;
  const qualifier = excess === undefined
    ? id === "converter" ? "A pass/fail comparison needs the applicable slip limit and matching commanded clutch state and load."
      : "Compare this measurement with the specification for this assembly and test setup."
    : excess > 0 ? `That is ${fmt(excess)} ${left.unit} above the supplied maximum of ${eligibleLimit?.value} ${left.unit}.`
      : `That is within the supplied upper limit of ${eligibleLimit?.value} ${left.unit}.`;
  const label = asksExcess && excess !== undefined ? "Amount above the supplied limit" : method.name;
  const nextChecks = id === "converter" && excess !== undefined && excess > 0
    ? ["Verify the engine and turbine signals and compare the trace with the commanded slip target at the same load. After a repair, repeat that comparison under the same conditions."] : undefined;
  const operands = id === "runout" ? [Math.max(left.value, right.value), Math.min(left.value, right.value)] : [left.value, right.value];
  return { urgency: "UNDETERMINED",
    title: asksExcess && excess === undefined ? `${method.name}: ${fmt(value)} ${left.unit}` : displayAnswer(raw, fmt(answer), left.unit, label),
    detail: `${method.name} is ${operands[0]} − ${operands[1] < 0 ? `(${operands[1]})` : operands[1]} = ${fmt(value)} ${left.unit}. ${qualifier}`,
    sources, nextChecks };
}
