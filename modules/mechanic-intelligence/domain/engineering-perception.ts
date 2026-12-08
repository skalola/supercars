import { parallelInvestigationInput } from "./control-investigation-strategy";
import { measurementQuestionStem } from "./measurement-report";
import { operatingPrincipleSubject } from "./operating-principle-index";
import { workshopTheorySubject } from "./workshop-relationship-index";
import { asksForManualExplanation, manualInquiryKind } from "./manual-grounding";
import { workshopComparisonPair } from "./workshop-comparison-pair";
import { orderedReadings } from "./ordered-readings";
import { canonicalUnit, measurementUnits, units, type Reading } from "./engineering-units";
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const quantities = new RegExp(
  "(?<![\\w.,+−-])([+−-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|[+−-]?\\.\\d+)\\s*(" +
    measurementUnits.map(escape).join("|") +
    ")(?![\\w²³])",
  "gu",
);
export type NumericObservation = Reading & {
  id: string;
  turn: number;
  start: number;
  end: number;
  quote: string;
  unitInherited?: true;
  seriesPosition?: number;
  spreadLimit?: true;
};
// A label or protection setting does not measure the current flowing through
// that device. Bind the qualification to this numeric mention, not the report.
export function isRatedObservation(turns: readonly string[], reading: NumericObservation) {
  const text = turns[reading.turn];
  const before = text.slice(0, reading.start).split(/[.!?;\n]/).at(-1) ?? "";
  const after = text.slice(reading.end).split(/[.!?;\n]/)[0];
  return /\b(?:rated(?: for| at)?|rating(?: of| is)?|nameplate(?: says| reads| lists| shows)?|label(?: says| reads)?|fuse marked)\s*$/i.test(before)
    || /^\s*(?:fuse|breaker|rating|nameplate)\b/i.test(after)
    || /^\s*(?:(?:figure|number|value|rating)\s+)?(?:is |was )?(?:printed|stamped|marked|listed) on\b/i.test(after);
}
function extractReadings(turns: readonly string[]) {
  const readings: NumericObservation[] = [];
  turns.forEach((text, turn) => {
    const series = orderedReadings(text);
    // Slash-free colon notation has no trailing unit. Only a locally declared
    // reduction defines the direction of this dimensionless shaft ratio.
    for (const match of text.matchAll(/(?<![\w.:+−-])(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)(?![\w:]|\.\d)/g)) {
      const start = match.index!, end = start + match[0].length;
      if (!/^\s+(?:gear\s+)?reduction\b/i.test(text.slice(end)) &&
          !/\breduction(?: ratio)?(?: is| of| is set to)?\s*$/i.test(text.slice(0, start))) continue;
      const rate = Number(match[1]) / Number(match[2]);
      if (Number.isFinite(rate) && rate >= 1) readings.push({id:"", turn, start, end, quote:match[0], unit:"1", value:rate});
    }
    // Bracket notation puts the shared unit after the closing delimiter.
    // Retain each endpoint as an observation, including its exact source span.
    const brackets = new RegExp("([\\[(])\\s*([+−-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*,\\s*([+−-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*([)\\]])\\s*("+measurementUnits.map(escape).join("|")+")(?![\\w²³/])","gu");
    for (const match of text.matchAll(brackets)) {
      const unit = canonicalUnit(match[5]);
      if (!unit) continue;
      const comma=match[0].indexOf(",");
      for (const [token,start] of [[match[2],match[0].indexOf(match[2])],[match[3],match[0].indexOf(match[3],comma+1)]] as const) {
        readings.push({id:"",turn,unit,value:Number(token.replace("−","-")),start:match.index!+start,end:match.index!+start+token.length,quote:token,unitInherited:true});
      }
    }
    for (const m of text.matchAll(quantities)) {
      const unit = canonicalUnit(m[2]),
        value = Number(m[1].replaceAll(",", "").replace("−", "-"));
      if (!unit || !Number.isFinite(value)) continue;
      const list = series.find((group) => group.values.at(-1)?.start === m.index);
      for (const [index, reading] of (list?.values.slice(0, -1) ?? []).entries()) {
        readings.push({ ...reading, turn, seriesPosition: index + 1, id: "q" + readings.length, unitInherited: true });
      }
      // In "range 20 to 30 psi" the trailing unit applies to both bounds. Keep the original span.
      const prefix = text.slice(0, m.index);
      const explicitInterval = prefix.match(
        /\b(?:(?:range|interval)(?:\s+is|\s+of)?|between|from)\s+([+−-]?\d+(?:\.\d+)?)\s*(?:to|through|and|–|—)\s*$/iu,
      );
      // A numeric en dash or a plus/minus symbol itself states the relationship;
      // neither requires a preceding noun. Preserve a shared trailing unit on
      // both operands. Do not treat subtraction or a negated value as a range.
      const compactInterval = prefix.match(/(?<![\w.,+−-])([+−-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(?:[–—±]|\+\s*\/\s*-)\s*$/u);
      const first = explicitInterval ?? compactInterval;
      if (first && first.index !== undefined) {
        const start = first.index + first[0].indexOf(first[1]);
        readings.push({
          id: "q" + readings.length,
          turn,
          start,
          end: start + first[1].length,
          quote: first[1],
          value: Number(first[1].replace("−", "-")),
          unit,
          unitInherited: true,
        });
      }
      readings.push({
        id: "q" + readings.length,
        turn,
        start: m.index!,
        end: m.index! + m[0].length,
        quote: m[0],
        ...(list && { seriesPosition: list.values.length }),
        ...(/(?:maximum (?:allowed |permitted )?spread|(?:allowed|permitted) spread|spread limit)\s*(?:is\s+|of\s+|[:=]\s*)?$/i.test(prefix) && { spreadLimit: true as const }),
        value,
        unit,
      });
    }
  });
  return readings.sort((a,b)=>a.turn-b.turn || a.start-b.start).map((q,i)=>({...q,id:"q"+i}));
}
// Keep the original reading and its source coordinates. Only live operands
// may be passed to a tool. Ambiguous corrections invalidate competing operands.
export function engineeringObservationState(input: readonly string[]) {
  const turns = input.map(measurementQuestionStem);
  const readings = extractReadings(turns);
  const superseded = new Map<string, string>();
  const revisedFrom = new Map<string, string>();
  const unresolved = new Set<string>();
  // Endpoint roles require a reported transition. A range, specification or
  // arbitrary pair of same-unit readings has no initial/final ordering.
  const endpoints = new Map<string, "initial" | "final">();
  for (let i = 1; i < readings.length; i++) {
    const first = readings[i - 1], last = readings[i];
    if (first.turn !== last.turn || units[first.unit] !== units[last.unit]) continue;
    const text = turns[first.turn];
    if (!/\b(?:fell|rose|increased|decreased|dropped|climbed|changed|went) from\s*$/i.test(text.slice(0, first.start)) ||
        !/^\s*to\s*$/i.test(text.slice(first.end, last.start))) continue;
    endpoints.set(first.id, "initial");
    endpoints.set(last.id, "final");
  }
  const compatible = (a: NumericObservation, b: NumericObservation) =>
    units[a.unit] === units[b.unit];
  const bound = (q: NumericObservation) => /\b(?:range|interval|tolerance|specifi(?:ed|cation)|minimum|maximum|target|limit|between)\b/i
    .test(turns[q.turn].slice(0, q.start).split(/[;!?]|\.(?!\d)/).at(-1) ?? "");
  for (const [turn, text] of turns.entries()) {
    const marker = /\b(?:correction|actually|i meant|should (?:have )?read|copied (?:the wrong|(?:the |an? )?adjacent) (?:meter )?(?:line|number|value|channel)|disregard|ignore (?:my|the) (?:earlier|first|previous)|misread|mistyped|corrected reading)\b/i.exec(text);
    if (!marker) continue;
    // Asking whether a component actually drew a value is not a revision.
    const lead = text.slice(0, marker.index).split(/[!?;]|\.(?!\d)/).at(-1)?.trim();
    if (marker[0].toLowerCase() === "actually" && /^(?:did|does|is|was|were|can|could|how|what)\b/i.test(lead ?? "")) continue;
    const mentions = readings.filter(q => q.turn === turn && q.start >= marker.index);
    const negated = mentions.filter(q => /(?:\bnot|\binstead of|\brather than)\s*$/i.test(text.slice(marker.index,q.start)));
    const updates = mentions.filter(q => !negated.includes(q));
    for (const rejected of negated) unresolved.add(rejected.id);
    if (!updates.length) {
      for (const q of readings) if (q.turn < turn && !bound(q)) unresolved.add(q.id);
      continue;
    }
    for (const next of updates) {
      const clause = text.slice(0, next.start).split(/[;!?]|\.(?!\d)/).at(-1) ?? "";
      if (!/\b(?:correction|actually|meant|should (?:have )?read|wrong|misread|mistyped|corrected)\b/i.test(clause) &&
        updates[0] !== next) continue;
      const candidates = readings.filter(q => (q.turn < turn || q.turn === turn && q.start < marker.index) &&
        !superseded.has(q.id) && compatible(q, next) && bound(q) === bound(next));
      const named = (q: NumericObservation): readonly string[] => {
        const phrase = turns[q.turn].slice(0,q.start).split(/[;!?:]|\.(?!\d)/).at(-1) ?? "";
        return phrase.toLowerCase().match(/\b(?:left|right|front|rear|inlet|outlet|intake|exhaust|bank [12]|cylinder \d+|input|output|loaded|unloaded|hot|cold|cool|idle|startup|fan|blower|pump|lamp|motor|solenoid|heater)\b/g) ?? [];
      };
      const qualifiers = named(next);
      const endpoint = clause.match(/\b(initial|starting|final|ending) (?:reading|measurement|value|temperature|pressure|voltage|speed)\b/i)?.[1];
      const requestedRole = endpoint && (/^(?:initial|starting)$/i.test(endpoint) ? "initial" : "final");
      const preceding = candidates.filter(q =>
        (!requestedRole || endpoints.get(q.id) === requestedRole) &&
        (!negated.length || negated.some(old => old.unit === q.unit && old.value === q.value)) &&
        (!qualifiers.length || qualifiers.every(label => named(q).includes(label))));
      if (candidates.length && !preceding.length) {
        for (const q of [...candidates, next]) unresolved.add(q.id);
        continue;
      }
      if (preceding.length === 1) {
        superseded.set(preceding[0].id, next.id);
        revisedFrom.set(next.id, preceding[0].id);
        const role = endpoints.get(preceding[0].id);
        if (role) endpoints.set(next.id, role);
        unresolved.delete(preceding[0].id);
        for (const rejected of negated) {
          superseded.set(rejected.id,next.id);
          unresolved.delete(rejected.id);
        }
      } else if (preceding.length > 1) {
        for (const q of [...preceding, next]) unresolved.add(q.id);
      }
    }
  }
  return {readings, superseded, revisedFrom, unresolved,
    active: readings.filter(q => !superseded.has(q.id) && !unresolved.has(q.id))};
}

/** The first source observation revised by this value. The old number echoed in
 * "3 A, not 4 A" is never a new source of operating-condition evidence. */
export function originalMeasurement(state: ReturnType<typeof engineeringObservationState>, reading: NumericObservation) {
  let source = reading;
  while (state.revisedFrom.has(source.id)) {
    const earlier = state.readings.find(q => q.id === state.revisedFrom.get(source.id));
    if (!earlier) break;
    source = earlier;
  }
  return source;
}

export function engineeringObservations(turns: readonly string[]) {
  return engineeringObservationState(turns).active;
}

// A completed calculation no longer has a pending question. An explicit reference
// can still address its measurements within the selected vehicle investigation.
export function referencesEngineeringHistory(current: string, earlier: readonly string[]) {
  if (!earlier.length) return false;
  const refers = /\b(?:earlier|previous|original|initial|first|second|same|corrected)\b(?:[ -]+[\w-]+){0,3}[ -]+(?:run|pass|sample|frame|capture|test|reading|measurement|result|figure|value|load|motor|lamp|pump|sensor|component|circuit)\b/i;
  const correction = /\b(?:correction|misread|mistyped|i meant|correct my|recalculate)\b/i;
  return (refers.test(current) || correction.test(current)) && engineeringObservations(earlier).length > 0;
}

export function hasEngineeringQuantities(turns: readonly string[]) {
  return engineeringObservations(turns).length >= 2;
}
// A request for a network quantity can be meaningful even before the user
// has its diagram or a single value. Keep the existing eligibility gates.
export function hasNetworkObjective(turns: readonly string[]) {
  return /\b(?:equivalent|combined|effective|net|total) resistance\b/i.test(turns.at(-1) ?? "")
    && /\b(?:resistors?|circuit|network|wiring|harness|terminals?|branches|loop)\b/i.test(turns.join(" "));
}
export function hasOutstandingCalculation(turns: readonly string[], existingAnswer = "") {
  const latest = turns.at(-1) ?? "";
  const quantitativeAsk = /\b(?:calculate|convert|compute|how (?:many|much)|(?:express|report|give) (?:both |the )?(?:interval|range|bounds)|(?:what|which) (?:is |was )?(?:the |its )?(?:actual |electrical |net |equivalent )?(?:resistance|power|force|voltage|current)|(?:range|interval) in)\b/i;
  return quantitativeAsk.test(latest)
    && !/\b(?:factory|specification|torque spec|safe to|should I drive)\b/i.test(latest)
    && engineeringObservations([latest]).length > 0
    && !engineeringObservations([existingAnswer]).length && !workshopComparisonPair(latest);
}
export function cognitiveEligible(
  turns: readonly string[],
  guidance: {
    urgency: string;
    title?: string;
    showParts?: boolean;
    observationsUnavailable?: boolean;
    testComparisonStatus?: string;
    electricalPathFinding?: string;
    vehicleReferences?: readonly unknown[];
    topic?: string;
    question?: string;
    nextTest?: unknown;
    equivalentAnswers?: readonly string[];
  },
  audience: "OWNER" | "SHOP",
  nativeInquiry = false,
) {
  if (
    guidance.urgency === "IMMEDIATE" ||
    guidance.showParts ||
    guidance.observationsUnavailable ||
    guidance.testComparisonStatus || guidance.electricalPathFinding ||
    guidance.vehicleReferences?.length ||
    guidance.topic === "DIAGNOSTIC_CODE" ||
    guidance.topic === "OBD_RECORD"
  )
    return false;
  if (parallelInvestigationInput(turns)) return true;
  if (guidance.equivalentAnswers?.length || guidance.nextTest || (guidance.topic === "MEASUREMENT" && !guidance.question)) {
    return hasOutstandingCalculation(turns,guidance.title);
  }
  if (
    audience === "SHOP" || (nativeInquiry && !guidance.topic) ||
    (turns.length === 1 && asksForManualExplanation(manualInquiryKind(turns[0])) &&
      !!(operatingPrincipleSubject(turns[0]) || workshopTheorySubject(turns[0]))) ||
    /\b(?:symbolically|rearrange the equation)\b/i.test(turns.at(-1) ?? "") ||
    hasEngineeringQuantities(turns) || hasNetworkObjective(turns) ||
    (/\bconvert\b/i.test(turns.at(-1) ?? "") && engineeringObservations(turns).length > 0)
  )
    return true;
  return Boolean(
    guidance.question &&
      /[?]|\b(?:explain|calculate|diagnose|measure|compare|interpret|describe|identify|purpose|function|principle|mechanism|name|what|why|how|hesitat\w*|stalls?|vibrat\w*|intermittent)\b/i.test(turns.at(-1) ?? ""),
  );
}

// An exact standalone conversion has no implied vehicle specification or diagnostic conclusion.
export function directUnitConversion(turns: readonly string[]) {
  if (turns.length !== 1) return null;
  const match =
    /^(?:[Pp]lease )?[Cc]onvert (?:\d+(?:\.\d+)?|\.\d+) (\S+) (?:in|into|to) ([\w°Ω²³·/]+)[?.!]?$/u.exec(
      turns[0].trim(),
    );
  if (!match) return null;
  const from = canonicalUnit(match[1]),
    to = canonicalUnit(match[2]);
  return from && to && from !== to ? { from, to } : null;
}
