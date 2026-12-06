import { readDiameterObservation } from "./diameter-observation";
import { connector, formatMeasurementAnswer, lengthUnit, numeral, sweepPair, upperLimit } from "./measurement-quantity";
import { measurementQuestionStem } from "./measurement-report";
import type { ConsumerGuidance } from "./consumer-guidance";
import { mechanicalMeasurements } from "./mechanical-measurement-evidence";

const fmt = (value: number) => Number(value.toFixed(9)).toString();

export const normalizeMeasurement = (text: string) => text.toLowerCase().replace(/[−–]/g, "-")
  .replace(/\bminus\s+(?=[.\d])/g, "-").replace(/\bplus\s+(?=[.\d])/g, "+");

const methods = {
  bearing: { subject: /\b(?:journal|bearing (?:id|bore|inside diameter|inner diameter|internal diameter)|(?:main|assembled|installed|torqued) bearing)\b/, intent: /\bclearance\b/, name: "Diametral bearing clearance", unit: lengthUnit,
    request: "What are the assembled bearing inside diameter and the mating journal diameter, in the same units?" },
  guide: { subject: /\b(?:guide bore|valve guide|valve stem|guide[- ]clearance)\b/, intent: /\bclearance\b/, name: "Diametral guide clearance", unit: lengthUnit,
    request: "What are the guide bore and the matching valve stem diameters, in the same units?" },
  runout: { subject: /\bflywheel\b/, intent: /\b(?:runout|total indicat(?:ed|or) (?:reading|travel))\b/, name: "Total indicated runout", unit: lengthUnit,
    request: "What were the lowest and highest indicator readings at the same location over one full revolution, including their signs and units?" },
} as const;

type Dimension = keyof typeof methods;
const amount = String.raw`${numeral}\s*${lengthUnit}`;
const article = "(?:(?:the|a|an|my|our) )?";
const turn = "(?:over|during|through|for) (?:(?:(?:one|a) (?:full |complete )?|an entire )(?:flywheel )?(?:turn|rotation|revolution)|360[- ]degrees)";
const sweepWithTurn = new RegExp(`^(?:${turn}, (.+)|(.+) ${turn})$`);
const runoutReading = new RegExp(String.raw`^${article}(?:highest|high|maximum|lowest|low|minimum) (?:reading|indication)${connector}${amount}$`);
const inspectionHeader = {
  guide: /^(?:valve stem seal|valve guide) (?:inspection|check)$/,
  bearing: /^(?:journal|bearing) (?:inspection|clearance check)$/,
  runout: /^flywheel (?:inspection|runout check)$/,
};
const sweep = new RegExp(String.raw`^${article}(?:flywheel )?(?:dial )?indicator (?:sweeps?|swept|swings?|swung|travels?|moved) (?:from|between) ${numeral}\s*(?:${lengthUnit})?\s*(?:to|and)\s*${amount}$`);
function limitQuantity(id: Dimension) {
  return id === "runout" ? "(?:flywheel )?runout" : `(?:${id}[- ])?(?:diametral )?clearance`;
}

// Check the whole report. An amount from another assembly, a fractional
// revolution, a hypothetical reading or a new indicator zero changes its meaning.
function readDimensionReport(id: Dimension, report: string) {
  const quantity = limitQuantity(id);
  const limit = new RegExp(String.raw`^${article}(?:supplied |stated )?(?:${quantity} (?:upper limit|limit|maximum)|(?:maximum|max|upper limit) ${quantity})${connector}${amount}$`);
  const diameters: NonNullable<ReturnType<typeof readDiameterObservation>>[] = [];
  let readings = 0, limits = 0, observedTurns = 0;
  for (const sentence of report.split(/\.\s+|;\s*/)) {
    if (inspectionHeader[id].test(sentence)) continue;
    const event = id === "runout" && sweepWithTurn.exec(sentence);
    if (event) observedTurns++;
    const values = event ? event[1] ?? event[2] : sentence;
    for (const clause of values.split(/,\s+|\s+and\s+(?=[a-z])/)) {
      if (!event && limit.test(clause)) limits++;
      else if (id !== "runout") {
        const observation = readDiameterObservation(clause, id);
        if (!observation || observation.value <= 0 || !Number.isFinite(observation.value)
          || diameters.some(other => other.surface === observation.surface)) return;
        diameters.push(observation);
      } else if (!event) return;
      else if (runoutReading.test(clause)) readings++;
      else if (sweep.test(clause)) readings += 2;
      else return;
    }
  }
  if (limits > 1) return;
  if (id === "runout") {
    if (readings === 2 && observedTurns === 1) return sweepPair(report);
    return;
  }
  return [diameters.find(d => d.surface === "inside"), diameters.find(d => d.surface === "outside")];
}

const missingDiameter = {
  bearing: { inside: "What is the assembled bearing inside diameter", outside: "What is the mating journal outside diameter" },
  guide: { inside: "What is the mating valve guide inside diameter", outside: "What is the mating valve stem outside diameter" },
} as const;

const clearanceQuestion = /^(?:(?:what (?:is|was)|what (?:else )?do you need to (?:determine|calculate)|which (?:other |additional )?measurement (?:do you need|is needed) to (?:determine|calculate)) (?:the |its )?(?:(?:diametral|radial|bearing|guide|valve guide) )?(?:oil )?clearance|(?:diametral|radial) clearance)\?$/;
const runoutQuestion = /^what (?:is|was) (?:the )?(?:total indicated |flywheel )?runout\?$/;
const excessQuestion = /^(?:how (?:far|much) (?:above|over) the (?:supplied |stated )?(?:maximum|limit) (?:is|was) (?:it|the (?:clearance|runout))|by how much does (?:it|the (?:clearance|runout)) exceed the (?:maximum|limit))\?$/;
const excessIntent = /\b(?:how (?:far|much) (?:above|over)|by how much .*exceed)\b/;

function measurementClauses(text: string) {
  return text.split(/(?<=[?!])\s*|\.(?=\s|$)\s*/).filter(Boolean);
}

export function dimensionalInquiry(raw: string, followUp?: string): ConsumerGuidance | undefined {
  const stem = measurementQuestionStem(raw);
  const text = normalizeMeasurement(stem);
  if (!text.endsWith("?")) return;
  if (followUp !== undefined) {
    const observation = normalizeMeasurement(followUp.trim()).replace(/\.$/, "");
    if (/[?!]/.test(observation)) return;
    const linked = /^for the same (bearing|valve guide|flywheel), (.+)$/.exec(observation);
    const report = linked ? linked[2] : observation;
    const original = pairedMeasurementGuidance(stem, text, true);
    if (!original?.question) return;
    const clauses = measurementClauses(text);
    const question = clauses.pop();
    if (!question?.endsWith("?")) return;
    const candidates = (Object.keys(methods) as Dimension[]).filter(id => methods[id].subject.test(text));
    if (candidates.length !== 1) return;
    const id = candidates[0];
    if (linked && linked[1] !== ({ guide: "valve guide", runout: "flywheel", bearing: "bearing" })[id]) return;
    let updatedReport = report;
    if (!readDimensionReport(id, report)?.every(Boolean)) {
      // A single additional diameter can complete an unambiguous pair. A retest,
      // correction, conflicting reading or different assembly cannot inherit it.
      if (id === "runout") return;
      const priorReport = clauses.join(". ");
      const prior = readDimensionReport(id, priorReport);
      if (!prior || Boolean(prior[0]) === Boolean(prior[1])) return;
      const missingInside = !prior[0];
      const component = id === "bearing" ? (missingInside ? "bearing ID" : "journal OD")
        : (missingInside ? "guide bore" : "valve stem OD");
      const labeled = new RegExp(`^${amount}$`).test(report) ? `${component.toLowerCase()} ${report}` : report;
      const addition = readDiameterObservation(labeled, id);
      if (!addition || (addition.surface === "inside") !== missingInside) return;
      updatedReport = `${priorReport}. ${labeled}`;
    }
    const updated = `${updatedReport}. ${question}`;
    return pairedMeasurementGuidance(updated, updated, true);
  }
  return pairedMeasurementGuidance(stem, text, true);
}

export function pairedMeasurementGuidance(raw: string, text: string, strictQuestion = false): ConsumerGuidance | undefined {
  const asksExcess = excessIntent.test(text);
  const hits = (Object.keys(methods) as Dimension[]).filter(id => methods[id].subject.test(text) && (methods[id].intent.test(text) || asksExcess));
  if (hits.length !== 1 || !/\d/.test(text)) return;
  const id = hits[0];
  const method = methods[id];
  if (!new RegExp(String.raw`(?:\d|\.)\s*${method.unit}(?![\w/])`, "i").test(text)) return undefined;
  const evidence = mechanicalMeasurements[id];
  const sources = [{ label: evidence.source.publisher + " measurement reference", href: evidence.source.url }];
  const clarify = (): ConsumerGuidance => ({ urgency: "UNDETERMINED", title: `Confirm the readings for ${method.name.toLowerCase()}`,
    detail: evidence.relationship, question: method.request, sources });
  const clauses = measurementClauses(text);
  const questions = clauses.filter(part => part.endsWith("?"));
  const asks = questions[0];
  if (questions.length > 1 || (asks && !(id === "runout" ? runoutQuestion : clearanceQuestion).test(asks) && !excessQuestion.test(asks))) {
    return strictQuestion ? undefined : clarify();
  }
  if (asks && ((id !== "bearing" && /\bbearing\b/.test(asks)) || (id !== "guide" && /\bguide\b/.test(asks))
    || (id !== "runout" && /\brunout\b/.test(asks)) || (id === "runout" && /\bclearance\b/.test(asks)))) return clarify();
  const report = clauses.filter(part => !part.endsWith("?")).join(". ");
  const pair = readDimensionReport(id, report);
  if (!pair) return clarify();
  const [left, right] = pair;
  if (id !== "runout" && Boolean(left) !== Boolean(right)) {
    const known = (left ?? right)!;
    return { ...clarify(), question: `${missingDiameter[id][left ? "outside" : "inside"]} in ${known.unit === "in" ? "inches" : known.unit}?` };
  }
  if (/\b(?:correction|retest|instead of|should (?:read|measure)|expected to (?:be|read))\b/.test(text)) return clarify();
  if (!left || !right || left.unit !== right.unit || /\b(?:different (?:times|samples|units)|not (?:the )?(?:engine|turbine|bearing|journal|stem|guide)|later|earlier|yesterday|not simultaneous|not (?:measured |recorded )?at the same time|unsure|unconfirmed)\b/.test(text)) return clarify();
  if (!Number.isFinite(left.value) || !Number.isFinite(right.value)) return clarify();
  if (id === "runout" && /\b(?:highest|high|maximum) (?:reading|indication)\b/.test(report) && left.value < right.value) return clarify();
  if (id !== "runout" && (left.value < 0 || right.value < 0)) return clarify();
  if ((id === "guide" || id === "bearing") && /\bradial\b/.test(text)) return {
    ...clarify(), question: "The two diameters give diametral clearance. Are you asking for the nominal gap with the shaft centered, or a measured gap at one side?",
  };

  const difference = id === "runout" ? Math.abs(left.value - right.value) : left.value - right.value;
  if ((id === "bearing" || id === "guide") && (difference < 0 || !left.value || !right.value)) return clarify();
  const value = Number(fmt(difference));
  const limit = upperLimit(report, limitQuantity(id), method.unit);
  const eligibleLimit = limit && limit.unit === left.unit && limit.value >= 0 ? limit : undefined;
  const excess = eligibleLimit ? Number(fmt(value - eligibleLimit.value)) : undefined;
  if (asksExcess && excess === undefined) return {
    ...clarify(), question: `What upper limit applies to this ${id === "runout" ? "runout" : "diametral clearance"} in ${left.unit}?`,
  };
  const answer = asksExcess && excess !== undefined ? Math.max(0, excess) : value;
  const qualifier = excess === undefined
    ? "Compare this measurement with the specification for this assembly and test setup."
    : excess > 0 ? `That is ${fmt(excess)} ${left.unit} above the supplied maximum of ${eligibleLimit?.value} ${left.unit}.`
      : `That is within the supplied upper limit of ${eligibleLimit?.value} ${left.unit}.`;
  const label = asksExcess && excess !== undefined ? "Amount above the supplied limit" : method.name;
  const setupNote = id === "bearing" && "setup" in left && !left.setup
    ? " This represents installed clearance only if the bearing was clamped to specification when measured." : "";
  const operands = id === "runout" ? [Math.max(left.value, right.value), Math.min(left.value, right.value)] : [left.value, right.value];
  return { urgency: "UNDETERMINED",
    title: formatMeasurementAnswer(raw, fmt(answer), left.unit, label),
    equivalentAnswers: [`${fmt(answer)} ${left.unit}`],
    detail: `${method.name} is ${operands[0]} − ${operands[1] < 0 ? `(${operands[1]})` : operands[1]} = ${fmt(value)} ${left.unit}. ${qualifier}${setupNote}`,
    sources };
}
