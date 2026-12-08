import type { ConsumerGuidance } from "./consumer-guidance";
import { numeral } from "./measurement-quantity";
import { measuredLimitDecision } from "./service-decision";

const units = String.raw`(?:l\/min|mm|degrees?\s*c|°\s*c)`;
const single = new RegExp(String.raw`^(${numeral})\s*(${units})$`, "i");
const range = new RegExp(String.raw`^(${numeral})\s*(${units})?\s*(?:to|through|–|-)\s*(${numeral})\s*(${units})$`, "i");
const quantities = [
  { name: "backlash", scope: /\bbacklash\b/i, unit: "mm", reading: "(?:backlash|measurement|reading)" },
  { name: "drum inside diameter", scope: /\bdrum\b(?=[^.!?;]*\binside diameter\b)/i, unit: "mm", reading: "(?:drum inside diameter|inside diameter|diameter|measurement|reading)" },
  { name: "steering flow", scope: /\b(?:hydraulic )?steering (?:pump )?flow\b/i, unit: "L/min", reading: "(?:gauge|steering (?:pump )?flow|flow|reading)" },
  { name: "crankcase flow", scope: /\bcrankcase flow\b/i, unit: "L/min", reading: "(?:crankcase flow|flow|reading)" },
  { name: "outlet temperature", scope: /\b(?:center|centre|vent) outlet\b|\bvent temperature\b/i, unit: "degrees C", reading: "(?:center outlet|outlet(?: temperature)?|vent temperature|reading)" },
];
const canonical = (unit: string) => /^(?:degree|°)/i.test(unit) ? "degrees C" : /^l/i.test(unit) ? "L/min" : "mm";

function parseLimit(statement: string, unit: string) {
  const tail = statement.replace(/ under (?:the |a )?(?:specified load|recorded conditions|stated test condition)$/i, "");
  const fields = /^(.*?)([+-]?(?:\d|\.)[\s\S]*)$/.exec(tail);
  if (!fields || /\b(?:not|unknown|different|other|estimated|previous|old|if|target)\b/i.test(fields[1])) return;
  const prefix = fields[1].trim();
  // The subject has been replaced with @. Require the whole limit clause to
  // describe it, so a nearby component's specification cannot supply its limit.
  if (!/^(?:(?:for a teaching case |during (?:a |the )?)?(?:the |a |our |my )?(?:acceptable )?@(?: check)?(?: is marked with a)?(?: (?:supplied|reference|specification|spec|range|minimum|maximum|inside diameter|diameter|limit|for a gearset|the supplied|is|of|calls for|allows|at least|at most|to))*|(?:the |a )?(?:minimum|maximum) @ (?:is|of))$/i.test(prefix)) return;
  const span = range.exec(fields[2]);
  if (span && /\b(?:range|reference|spec(?:ification)?|acceptable|allows)\b/i.test(prefix)
    && canonical(span[4]) === unit && (!span[2] || canonical(span[2]) === unit)) {
    const low = Number(span[1].replaceAll(",", "")), high = Number(span[3].replaceAll(",", ""));
    if (Number.isFinite(low) && Number.isFinite(high) && low < high) return { low, high };
  }
  const bound = single.exec(fields[2]);
  if (!bound || canonical(bound[2]) !== unit) return;
  const value = Number(bound[1].replaceAll(",", ""));
  if (!Number.isFinite(value)) return;
  const lower = /\b(?:minimum|min|at least)\b/i.test(prefix);
  const upper = /\b(?:maximum|max|at most)\b/i.test(prefix);
  if (lower !== upper) return lower ? { low: value, high: Infinity } : { low: -Infinity, high: value };
}

// Compare only the stated criterion for one quantity. Each operand must come
// from its own affirmative statement. Options and the question supply no values.
export function suppliedMeasurementRange(stem: string, earlier?: string): ConsumerGuidance | undefined {
  const clauses = stem.trim().split(/(?:\.(?=\s)|;)\s*/);
  if (earlier && clauses.length === 1 && /\bunder (?:that|the same) (?:load|conditions?)\b/i.test(stem)
    && suppliedMeasurementRange(earlier)?.question) {
    const [reference, , question] = earlier.trim().split(/(?:\.(?=\s)|;)\s*/);
    return suppliedMeasurementRange([reference, stem.trim().replace(/\.$/, ""), question].join(". "));
  }
  if (clauses.length !== 3) return;
  return compareMeasurement(clauses[0], clauses[1], clauses[2], false);
}

// A separately supplied limit needs a named subject in the observation too.
// A generic gauge reading cannot establish which component was tested.
export function rangeFromReference(reference: string, inquiry: string, followUp?: string) {
  const parts = inquiry.trim().split(/(?:\.(?=\s)|;)\s*/);
  if (parts.length !== 2 || /[;?!\n]|\.\s/.test(reference)) return;
  const criterion = reference.trim().replace(/\.$/, "");
  const result = compareMeasurement(criterion, parts[0], parts[1], true);
  if (followUp === undefined) return result;
  if (result?.question && / under (?:that|the same) (?:load|conditions?)[.!]?$/i.test(followUp)) {
    return compareMeasurement(criterion, followUp.trim().replace(/[.!]$/, ""), parts[1], true);
  }
}

function compareMeasurement(reference: string, observation: string, question: string, separateReference: boolean): ConsumerGuidance | undefined {
  if (!/^(?:how (?:far|much) (?:above|below) (?:the (?:minimum|maximum|upper bound|lower bound|limit)|range) is it|what is the (?:shortfall|excess)|is (?:it|this|that) (?:within|above|below) (?:the )?(?:range|limit|specification)|which (?:result follows|(?:assessment|conclusion) is supported|description fits))\?$/i.test(question)) return;
  const subjects = quantities.filter(q => q.scope.test(reference));
  if (subjects.length !== 1 || quantities.some(q => q !== subjects[0] && q.scope.test(observation))) return;
  const subject = subjects[0];
  if (separateReference && !subject.scope.test(observation)) return;
  const limit = parseLimit(reference.replace(subject.scope, "@"), subject.unit);
  if (!limit) return;
  const sample = new RegExp(String.raw`^(?:(?:a|the|my|our) )?(?:(?:repeatable|largest valid|actual|recorded|measured) )?${subject.reading} (?:reads?|measures?|is|was|measured|recorded)(?: at)? (${numeral})\s*(${units})(?: (under (?:that|the same) (?:load|conditions?)|at idle|unloaded|under a different load))?$`, "i").exec(observation);
  if (!sample || canonical(sample[2]) !== subject.unit) return;
  const condition = sample[3]?.toLowerCase();
  const needsMatch = / under /i.test(reference) && (separateReference || !/under the recorded conditions$/i.test(reference));
  if ((needsMatch && !condition) || (condition && !/^under (?:that|the same) /.test(condition))) {
    return { urgency: "UNDETERMINED", topic: "MEASUREMENT", title: "Match the measurement conditions",
      detail: `The supplied limit applies to ${subject.name} under its specified test conditions.${condition ? " The reported test condition differs or is unconfirmed." : ""}`,
      question: `What was the ${subject.name} reading under the conditions specified for that limit?`, sources: [] };
  }
  const value = Number(sample[1].replaceAll(",", ""));
  if (!Number.isFinite(value) || (subject.unit !== "degrees C" && (value < 0 || (Number.isFinite(limit.low) && limit.low < 0) || limit.high < 0))) return;
  const below = value < limit.low, above = value > limit.high;
  const distance = Number(Math.max(limit.low - value, value - limit.high, 0).toPrecision(12));
  if (!Number.isFinite(distance)) return;
  const criterion = Number.isFinite(limit.low) && Number.isFinite(limit.high) ? `${limit.low} to ${limit.high}`
    : Number.isFinite(limit.low) ? `a minimum of ${limit.low}` : `a maximum of ${limit.high}`;
  const position = below ? "below the minimum" : above ? "above the maximum" : "within the supplied limit";
  const asksAmount = /^(?:how|what is the (?:shortfall|excess))/i.test(question);
  const directionMatches = (below && /below|shortfall/i.test(question)) || (above && /above|excess/i.test(question));
  return { urgency: "UNDETERMINED", topic: "MEASUREMENT",
    serviceDecision: asksAmount ? undefined : measuredLimitDecision(subject.name, value, limit.low, limit.high),
    equivalentAnswers: asksAmount ? undefined : [below ? "Below range" : above ? "Above range" : "Within range"],
    title: asksAmount && directionMatches ? `${distance} ${subject.unit}` : `Measured ${subject.name} is ${position}`,
    detail: `You supplied ${criterion} ${subject.unit} for ${subject.name} and a reading of ${value} ${subject.unit}. `
      + (below || above ? `The reading is ${distance} ${subject.unit} ${position}.` : "The reading satisfies that numerical criterion."),
    sources: [] };
}
