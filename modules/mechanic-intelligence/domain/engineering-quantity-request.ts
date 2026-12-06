// Interpret a reporting field or a supplied measurement interval. The operands
// retain report coordinates so a result can be traced or invalidated by a correction.
import { engineeringObservationState, type NumericObservation } from "./engineering-perception";
import { calculateEngineering, type EngineeringAudience } from "./engineering-tools";
import { canonicalUnit, measurementUnits, units } from "./engineering-units";
import { measurementSample, separateSamples } from "./measurement-sample";
import { executeCognitivePlan } from "./engineering-plan";

type Status = "VALIDATED" | "MISSING_EVIDENCE" | "INVALID_REASONING";
type Calculation = {
  op: string;
  args: string[];
  operands?: { value: number; unit: string }[];
  value: number;
  unit: string;
  text: string;
  formula: string;
  assumption: string;
};
type Shape = "SCALAR" | "INTERVAL" | "TOLERANCE";
type Range = {
  shape: Shape;
  role: "MEASURED" | "REFERENCE";
  readings: NumericObservation[];
  text: string;
  approximate: boolean;
};
const reporting =
  /\b(?:report(?:ing)?|record(?:ing)?|worksheet|field|form|express|logbook|column|entry|enter|convert|conversion|equivalent|units?)\b/i;
const verdict =
  /\b(?:pass|fail|within|inside|outside|verdict|conform|acceptable|in bounds|meets?|exceed|in tolerance|out of tolerance|out of spec)\b/i;
const reference =
  /\b(?:allow(?:ed|able)|acceptable|permitted|permissible|required|must be|tolerance|spec(?:ified|ification)?|manual|nominal|limits?|target)\b/i;
const approx = /(?:\b(?:about|approximately|approx\.?|roughly|around|estimated)\b|[~≈])/i;
const missing =
  /\b(?:not (?:measured|recorded|taken|available|known)|no (?:actual )?(?:reading|measurement)|only (?:an? )?example|hypothetical|example (?:gives|reads)|unsure|unknown reading)\b/i;
const unrelated =
  /\b(?:unrelated|another vehicle|different (?:vehicle|component|test point)|depending on|under different conditions)\b/i;
const protectedTask =
  /\b(?:safe to|safety|drive home|should [iw]e? drive|repair|replace|diagnos(?:e|is)|cause of|which (?:part|component) failed|factory (?:limit|spec)|adjust|torque spec|how (?:should|do) (?:i|we) (?:test|probe|install))\b/i;
const reportingTarget =
  /\b(?:field|worksheet|sheet|form|entry|display|column|record|log|report|card|template|enter|express|convert|conversion|interval into|range into|in units of|equivalent|what is|what would)\b/i;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const unitWords = new RegExp("(?<![\\w/])(" + measurementUnits.map(escape).join("|") + ")(?![\\w²³/])", "gu");
const n = (x: number) => Number(x.toPrecision(9));
const cleanBasis = (q: NumericObservation) => ({
  id: q.id,
  turn: q.turn,
  start: q.start,
  end: q.end,
  original: q.quote,
  value: q.value,
  unit: q.unit,
  unitInherited: !!q.unitInherited,
});
function reportSegments(turns: readonly string[]) {
  return turns.flatMap((text, turn) =>
    [...text.matchAll(/(?:[^.!?;\n]|\.(?=\d))+[.!?;]?/g)].map((m) => ({
      turn,
      start: m.index!,
      end: m.index! + m[0].length,
      text: m[0],
    })),
  );
}
function targetUnit(segments: ReturnType<typeof reportSegments>, readings: readonly NumericObservation[]) {
  const candidates = new Set<string>();
  for (const s of segments) {
    if (!reportingTarget.test(s.text) || /\b(?:not|rejects?|except|without|ignore|doesn['’]t)\b/i.test(s.text))
      continue;
    for (const m of s.text.matchAll(unitWords)) {
      const offset = s.start + m.index!;
      if (readings.some((q) => q.turn === s.turn && offset >= q.start && offset < q.end)) continue;
      // "in" is a preposition except in an explicitly named destination unit.
      if (m[1] === "in" && !/\b(?:in|to|into|requires|wants|takes)\s+$/i.test(s.text.slice(0, m.index))) continue;
      const unit = canonicalUnit(m[1]);
      if (unit) candidates.add(unit);
    }
  }
  return candidates.size === 1 ? [...candidates][0] : undefined;
}
function extractShapes(segments: ReturnType<typeof reportSegments>, active: readonly NumericObservation[]) {
  const shapes: Range[] = [];
  for (const s of segments) {
    const members = active.filter((q) => q.turn === s.turn && q.start >= s.start && q.end <= s.end);
    if (!members.length) continue;
    const role = reference.test(s.text) ? "REFERENCE" : "MEASURED";
    const approximate = approx.test(s.text);
    if (members.length === 2) {
      const [a, b] = members,
        connector = s.text.slice(a.end - s.start, b.start - s.start).trim();
      const tolerance = /^(?:(?:with (?:a |an )?(?:possible |measurement )?(?:error|uncertainty) of)\s+)?(?:±|\+\s*\/\s*-|plus or minus)$/i.test(connector);
      const interval =
        /^(?:to|through|[-–—])$/i.test(connector) ||
        (/^and$/i.test(connector) && /\bbetween\s*$/i.test(s.text.slice(0, a.start - s.start)));
      if (interval || tolerance) {
        shapes.push({
          shape: tolerance ? "TOLERANCE" : "INTERVAL",
          role,
          readings: members,
          text: s.text,
          approximate,
        });
        continue;
      }
    }
    for (const q of members) shapes.push({ shape: "SCALAR", role, readings: [q], text: s.text, approximate });
  }
  return shapes;
}

function comparable(turns: readonly string[], measured: Range, bound: Range) {
  const all = [...measured.readings, ...bound.readings];
  if (all.some((q) => separateSamples(measurementSample(turns, all[0]), measurementSample(turns, q)))) return false;
  const names = (s: string): readonly string[] =>
    s.toLowerCase().match(/\b(?:inlet|outlet|front|rear|left|right|hot|cold|unloaded|loaded|idle|bank [12])\b/g) ?? [];
  const observed = names(measured.text),
    specified = names(bound.text);
  return specified.every((s) => observed.includes(s));
}
function differenceUnit(unit: string) {
  return units[unit] === "temperature" ? "Δ" + unit : unit;
}
function intervalIn(range: Range, unit: string) {
  const values = range.readings.map((q, i) => {
    // A tolerance operand is a magnitude. Map its scale to a difference unit
    // before conversion so affine temperature offsets never enter its width.
    const isTolerance = range.shape === "TOLERANCE" && i === 1;
    const source = isTolerance ? { value: q.value, unit: differenceUnit(q.unit) } : q;
    return calculateEngineering("convert", [source], isTolerance ? differenceUnit(unit) : unit);
  });
  if (!values.every((v) => v.ok)) return;
  const [first, second] = values.map((v) => v.value);
  if (range.shape === "TOLERANCE") {
    if (second < 0) return;
    return { low: n(first - second), high: n(first + second), nominal: first, tolerance: second };
  }
  return { low: first, high: second ?? first };
}
export function resolveQuantityRequest(turns: readonly string[], audience: EngineeringAudience) {
  const text = turns.join(" "),
    latest = turns.at(-1) ?? "";
  if (!turns.length || turns.length > 6 || protectedTask.test(text) || text.length > 3500) return;
  const segments = reportSegments(turns);
  const final = segments.at(-1)?.text ?? latest;
  const state = engineeringObservationState(turns);
  const shapes = extractShapes(segments, state.active);
  const unit = targetUnit(segments, state.readings);
  const requestClauses = segments.filter(s => s.turn === turns.length - 1 && s.text.includes("?"));
  const isVerdict = verdict.test(final) || requestClauses.some(s => verdict.test(s.text));
  const widthRequest = /\b(?:width|how wide|span (?:width|size)|difference between)\b/i.test(final);
  const hasRange = shapes.some((s) => s.shape !== "SCALAR");
  const nominalWithoutLimits =
    /\b(?:nominal|target)\b/i.test(text) && /\b(?:no|without|unknown|missing)\b[^.?!;]{0,30}\btolerance\b/i.test(text);
  const incompatible = !!unit && state.active.length === 1 && units[state.active[0].unit] !== units[unit];
  const isReport =
    (reporting.test(text) || (hasRange && !!unit) || widthRequest) &&
    (!!unit || (widthRequest && hasRange)) &&
    (hasRange || incompatible || /\b(?:worksheet|field|form|entry|column|card|logbook|template)\b/i.test(text));
  if (!(isVerdict && (hasRange || nominalWithoutLimits)) && !isReport) return;
  const observed = shapes.filter((s) => s.role === "MEASURED"),
    allowed = shapes.filter((s) => s.role === "REFERENCE");
  const absoluteTarget =
    unit && units[unit] === "interval" && widthRequest && units[shapes[0]?.readings[0].unit] === "temperature"
      ? unit.slice(1)
      : unit;
  const comparisonUnit = isVerdict
    ? allowed[0]?.readings[0]?.unit
    : (absoluteTarget ?? (widthRequest ? shapes[0]?.readings[0].unit : undefined));
  const request = {
    kind: isVerdict ? "EVALUATE_SUPPLIED_LIMIT" : "REPORT_QUANTITY",
    audience,
    requestTurn: turns.length - 1,
    requestedUnit: unit ?? null,
    comparisonUnit: comparisonUnit ?? null,
    observations: state.readings.map((q) => ({ ...cleanBasis(q), supersededBy: state.superseded.get(q.id) ?? null })),
    quantities: shapes.map((s) => ({
      role: s.role,
      shape: s.shape,
      approximate: s.approximate,
      operandIds: s.readings.map((q) => q.id),
      normalized: comparisonUnit ? (intervalIn(s, comparisonUnit) ?? null) : null,
    })),
  };
  const respond = (status: Status, title: string, detail: string, calculations: Calculation[] = []) => ({
    status,
    title,
    detail,
    request,
    calculations,
  });
  if (state.unresolved.size || unrelated.test(text))
    return respond(
      "MISSING_EVIDENCE",
      "Identify the applicable measurement",
      "Which reported value and test condition apply to the requested quantity?",
    );
  if (isVerdict) {
    if (nominalWithoutLimits)
      return respond(
        "MISSING_EVIDENCE",
        "A nominal target cannot establish a pass",
        "Supply the permitted tolerance or acceptance interval for this measurement under the same conditions.",
      );
    if (allowed.length !== 1 || allowed[0].shape === "SCALAR") return;
    const criterion = allowed[0],
      basis = criterion.readings[0].unit;
    const limit = intervalIn(criterion, basis);
    if (!limit || limit.low > limit.high)
      return respond(
        "INVALID_REASONING",
        "The supplied interval is invalid",
        "Supply compatible lower and upper limits in ascending order.",
      );
    if (observed.length !== 1 || missing.test(text))
      return respond(
        "MISSING_EVIDENCE",
        "Supply the applicable measurement",
        `The stated acceptance interval is ${limit.low}–${limit.high} ${basis}. What value was measured at that point under the specified conditions?`,
      );
    const sample = observed[0];
    if (!comparable(turns, sample, criterion))
      return respond(
        "MISSING_EVIDENCE",
        "Match the measurement and reference conditions",
        "The observation and the supplied criterion must refer to the same component, test point and operating condition.",
      );
    const measured = intervalIn(sample, basis);
    if (!measured)
      return respond(
        "MISSING_EVIDENCE",
        "The reading and permitted interval have different dimensions",
        `Supply a ${units[basis]} measurement in units compatible with ${basis}.`,
      );
    if (measured.low > measured.high)
      return respond(
        "INVALID_REASONING",
        "Check the measurement endpoints",
        "The lower endpoint exceeds the upper endpoint.",
      );
    if (sample.approximate || criterion.approximate)
      return respond(
        "MISSING_EVIDENCE",
        "Measurement uncertainty is needed for a definite verdict",
        `The reported reading is approximately ${measured.low}${sample.shape === "SCALAR" ? "" : "–" + measured.high} ${basis}; the permitted interval is ${limit.low}–${limit.high} ${basis}. Supply the measurement uncertainty or a sufficiently precise reading.`,
      );
    const side =
      measured.low > limit.high
        ? "above"
        : measured.high < limit.low
          ? "below"
          : measured.low >= limit.low && measured.high <= limit.high
            ? "within"
            : "partly outside";
    const operands = sample.readings.map((q) => q.id),
      bounds = criterion.readings.map((q) => q.id);
    let calculations: Calculation[] = [];
    if (criterion.shape === "INTERVAL" && sample.shape !== "TOLERANCE") {
      const result = executeCognitivePlan(
        turns,
        {
          facts: [{ kind: "range", turn: criterion.readings[0].turn, quote: criterion.text }],
          steps: operands.map((id) => ({ op: "range", args: [id, ...bounds], unit: basis })),
          method: "none",
          evidence: [],
        },
        [],
      );
      if (!result) return;
      calculations = result.calculations;
    } else {
      const value = measured.low;
      calculations = [
        {
          op: "tolerance_comparison",
          args: [...operands, ...bounds],
          value,
          unit: basis,
          formula: "centre ± tolerance",
          assumption: "The supplied tolerance is symmetric.",
          text: `Measured interval ${measured.low}–${measured.high} ${basis} versus supplied interval ${limit.low}–${limit.high} ${basis}.`,
        },
      ];
    }
    const extent = sample.shape === "SCALAR" ? String(measured.low) : `${measured.low}–${measured.high}`;
    const gap =
      side === "above" ? n(measured.low - limit.high) : side === "below" ? n(limit.low - measured.high) : null;
    const deltaUnit = units[basis] === "temperature" ? `degrees (${basis} scale)` : basis;
    return respond(
      "VALIDATED",
      `The ${sample.shape === "SCALAR" ? "reading" : "measured interval"} is ${side} the supplied limits`,
      `${extent} ${basis} compared with ${limit.low}–${limit.high} ${basis} at the supplied conditions.${gap !== null ? ` It is ${gap} ${deltaUnit} ${side} the ${side === "above" ? "upper" : "lower"} limit.` : ""}`,
      calculations,
    );
  }
  if (!comparisonUnit) return;
  if (shapes.length !== 1 || missing.test(text))
    return respond(
      "MISSING_EVIDENCE",
      `Identify the reading to express in ${unit}`,
      "Supply the single value or measurement interval for the requested field. A reference example cannot establish the actual reading.",
    );
  const data = shapes[0];
  const values = intervalIn(data, comparisonUnit);
  if (!values)
    return respond(
      "MISSING_EVIDENCE",
      `A ${units[data.readings[0].unit]} reading cannot be expressed as ${units[comparisonUnit]}`,
      `The reported measurement is in ${data.readings[0].unit}. Supply a ${units[comparisonUnit]} measurement, or the independent physical relationship and additional readings needed to derive it.`,
    );
  if (values.low > values.high)
    return respond(
      "INVALID_REASONING",
      "Confirm the interval endpoints",
      "The first endpoint exceeds the second. Confirm the lower and upper endpoints before recording the span.",
    );
  const calculations: Calculation[] = [];
  for (const [i, q] of data.readings.entries()) {
    const isWidth = data.shape === "TOLERANCE" && i === 1;
    const source = isWidth ? { value: q.value, unit: differenceUnit(q.unit) } : q;
    const requested = isWidth ? differenceUnit(comparisonUnit) : comparisonUnit;
    const value = calculateEngineering("convert", [source], requested);
    if (!value.ok) return;
    calculations.push({
      ...value,
      op: "convert",
      args: [q.id],
      text: `${source.value} ${source.unit} = ${value.value} ${requested}`,
    });
  }
  const extent = `${values.low}–${values.high} ${comparisonUnit}`;
  if (widthRequest) {
    if (data.shape === "SCALAR")
      return respond(
        "MISSING_EVIDENCE",
        "Supply both endpoints",
        "The width requires both endpoints of the same measured interval.",
      );
    const deltaUnit = differenceUnit(comparisonUnit);
    const width = calculateEngineering(
      "difference",
      [
        { value: values.high, unit: comparisonUnit },
        { value: values.low, unit: comparisonUnit },
      ],
      deltaUnit,
    );
    if (!width.ok) return;
    const widthText = `The width of ${extent} is ${width.value} ${deltaUnit}.`;
    calculations.push({
      ...width,
      op: "difference",
      args: data.shape === "TOLERANCE" ? ["nominal+tolerance", "nominal-tolerance"] : [data.readings[1].id, data.readings[0].id],
      operands: [{ value: values.high, unit: comparisonUnit }, { value: values.low, unit: comparisonUnit }],
      text: widthText,
    });
    return respond(
      "VALIDATED",
      `${data.approximate ? "Approximately " : ""}${width.value} ${deltaUnit}`,
      widthText,
      calculations,
    );
  }
  if (data.shape === "TOLERANCE") {
    return respond(
      "VALIDATED",
      `${data.approximate ? "Approximately " : ""}${values.nominal} ${comparisonUnit} ± ${values.tolerance} ${differenceUnit(comparisonUnit)}`,
      `The full interval is ${extent}. ${calculations.map((c) => c.text).join("; ")}.`,
      calculations,
    );
  }
  return respond(
    "VALIDATED",
    `${data.approximate ? "Approximately " : ""}${values.low}${data.shape === "SCALAR" ? "" : "–" + values.high} ${comparisonUnit}`,
    calculations.map((c) => c.text).join("; ") + (data.shape === "INTERVAL" ? ". Both endpoints are retained." : "."),
    calculations,
  );
}
