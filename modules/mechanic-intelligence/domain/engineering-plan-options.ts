import { measurementQuestionStem } from "./measurement-report";
import { requestedComparison } from "./requested-comparison";
import { resistorTopology } from "./resistor-topology";
import { compositeToolCatalog, reportedCommonReference, reportedLoad } from "./engineering-composite-tools";
import { timedVolumeOperands } from "./timed-volume";
import { continuedWorkshopComparison, workshopComparisonPair } from "./workshop-comparison-pair";
import { measurementSample, separateSamples, shaftPairingConfirmed } from "./measurement-sample";
import { asksForDiagnosticInterpretation, reportingFieldUnit, requestedElectricalUnit } from "./engineering-question";
import { asksAboutSeries } from "./ordered-readings";
import { calculateEngineering, applicableEngineeringTools, ENGINEERING_DISCOVERY_LIMITS, type EngineeringAudience } from "./engineering-tools";
import { engineeringObservationState, isRatedObservation, type NumericObservation } from "./engineering-perception";
import { canonicalUnit, measurementUnits } from "./engineering-units";
export type Span = { id: string; turn: number; text: string; start: number };
function evidenceSpans(turns: readonly string[]): Span[] {
  const spans: Span[] = [];
  for (const [turn, text] of turns.entries()) {
    const re = /[^.!?;\n]+(?:\.(?=\d)[^.!?;\n]+)*(?:[.!?;](?!\d)|$)/g;
    for (const match of text.matchAll(re)) {
      const clean = match[0].trim();
      if (clean)
        spans.push({ id: "s" + spans.length, turn, text: clean, start: match.index! + match[0].indexOf(clean) });
    }
  }
  return spans;
}
export function planChoices(input: readonly string[], audience: EngineeringAudience = "OWNER") {
  const turns = input.map(measurementQuestionStem);
  const observationState = engineeringObservationState(turns);
  const readings = observationState.active;
  const spans = evidenceSpans(turns);
  const samples = new Map(readings.map(q => [q.id, measurementSample(turns, q)]));
  const choices: string[] = [];
  const add = (op: string, ids: string[]) => {
    const composite = compositeToolCatalog.find(tool => tool.id === op);
    if (conflictingUnit || (composite && (ids.length !== composite.maxOperands || !composite.audiences.includes(audience)))) return;
    const operands = ids.flatMap(id => samples.has(id) ? [samples.get(id)!] : []);
    // A requested change over time can legitimately compare separate runs. An instantaneous
    // result cannot. A diagnostic speed comparison also cannot mix fuel-trim banks.
    const instantaneous = ["power", "resistance", "voltage", "current", "ratio", "loaded_path"].includes(op) || wantsRatio || qualitative;
    if (operands.some((a, i) => operands.slice(i + 1).some(b =>
      (instantaneous && separateSamples(a, b))
      || (qualitative && trimInquiry && a.bank && b.bank && a.bank !== b.bank)))) return;
    if (requestedUnit) {
      if (op === "loaded_path" && requestedUnit !== "V") return;
      if (["range", "compare", "max_limit", "min_limit"].includes(op)) {
        const first = readings.find(q => q.id === ids[0])!;
        const compatible = op === "range"
          ? calculateEngineering("convert", [first], requestedUnit)
          : calculateEngineering("difference", [first, first], requestedUnit);
        if (!compatible.ok) return;
      }
    }
    const choice = [op, ...ids].join(" ");
    if (!choices.includes(choice)) choices.push(choice);
  };
  const spanOf = (q: NumericObservation) =>
    spans.find((s) => s.turn === q.turn && s.start <= q.start && s.start + s.text.length >= q.end);
  const ref = spans.find(s => reportedCommonReference(s.text));
  const underLoad = spans.find(s => reportedLoad(s.text));
  // Preserve the nearest explicit label before each reading. Ambiguous bindings remain unresolved.
  const label = (q: NumericObservation) => {
    const span = spanOf(q);
    if (!span) return "";
    const before = turns[q.turn].slice(span.start, q.start);
    const prev = readings
      .filter((prev) => prev.turn === q.turn && prev.end <= q.start && prev.end > span.start)
      .at(-1);
    return prev ? turns[q.turn].slice(prev.end, q.start) : before;
  };
  const specific = (q: NumericObservation) =>
    /specif|target|limit|maximum|minimum|nominal|required|request/i.test(label(q));
  // An explicit answer unit constrains both the offered operations and execution.
  // Match the request clause only. A unit mentioned in the report is not a target.
  const latest = turns.at(-1) ?? "";
  const ask = latest.match(/(?:^|[.!?;]\s+|,\s*)((?:what|which|how|is|are|can|could|do|does|did|should|calculate|compute|convert|give|find|express)\b[^!?]*?)[?.!]?$/i)?.[1] ?? "";
  const requested = measurementUnits.find((u) =>
    new RegExp("(?:into|in|to)\\s+" + u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[ ?.,;])", "u").test(ask),
  );
  const fieldUnit = spans.length >= 2 && spans.at(-2)?.turn === turns.length - 1
    ? reportingFieldUnit(spans.at(-2)!.text, spans.at(-1)!.text) : undefined;
  const to = requested ? canonicalUnit(requested) : fieldUnit;
  const wantsRatio = /\b(?:input.to.output|shaft|gear|speed) ratio\b/i.test(ask) || /\bratio of input.*output\b/i.test(ask)
    || /\b(?:how many )?input (?:turns|revolutions)\b[^?!.]*(?:per|for|to) (?:one|a single|each) output (?:turn|revolution)\b/i.test(ask);
  const implied = wantsRatio ? "1" : requestedElectricalUnit(ask);
  const conflictingUnit = to && implied && !calculateEngineering("convert", [{ value: 1, unit: implied }], to).ok;
  const requestedUnit = to ?? implied;
  const trimInquiry = /\b(?:fuel (?:trim|correction)|(?:total|combined) (?:trim|correction))\b/i.test(latest);
  const qualitative = asksForDiagnosticInterpretation(ask);
  // A numerical difference between two labeled sites cannot by itself prove
  // a particular failure. An explicit request for that difference remains valid.
  const asksForFaultEvidence = /\b(?:evidence|proof|prove|confirms?|rule out|condemn)\b/i.test(ask)
    && !/\b(?:calculate|compute|difference between|ratio between)\b/i.test(ask);
  const seriesRequest = readings.some(q => q.seriesPosition && q.turn === turns.length - 1) && asksAboutSeries(ask);
  if (readings.length <= ENGINEERING_DISCOVERY_LIMITS.maxReadings && !seriesRequest && !workshopComparisonPair(latest) && !continuedWorkshopComparison(turns.at(-2), latest)) {
    if (to)
      for (const q of readings)
        if (!q.spreadLimit && q.unit !== to && calculateEngineering("convert", [q], to).ok) add("convert", [q.id, to]);

    if (ref && underLoad) {
      const volts = readings.filter((q) => calculateEngineering("convert", [q], "V").ok);
      for (const a of volts)
        for (const b of volts)
          for (const c of volts) {
            if (
              /battery|source|supply voltage/i.test(label(a)) &&
              /feed|positive terminal|supply terminal/i.test(label(b)) &&
              /return|ground terminal|negative terminal/i.test(label(c)) &&
              new Set([a.id, b.id, c.id]).size === 3 &&
              a.turn === b.turn &&
              b.turn === c.turn &&
              ref.turn === a.turn &&
              underLoad.turn === a.turn &&
              [b, c].every((q) => spanOf(q))
            )
              add("loaded_path", [a.id, b.id, c.id]);
          }
    }
    const rangeSpan = spans.find(
      (s) => /\b(?:range|between)\b/i.test(s.text) && /\b(?:to|through|and)\b|[–—]/.test(s.text),
    );
    if (rangeSpan) {
      const pair = readings.filter((q) => spanOf(q) === rangeSpan);
      const width = pair.length === 2 && calculateEngineering("difference", [pair[1], pair[0]]);
      if (width && width.ok && width.value >= 0)
        for (const q of readings)
          if (!pair.includes(q) && pair.every((limit) => calculateEngineering("difference", [q, limit]).ok))
            add("range", [q.id, ...pair.map((v) => v.id)]);
    }
    for (const a of readings)
      for (const b of readings) {
        if (a.spreadLimit || b.spreadLimit || a.id === b.id || !calculateEngineering("difference", [a, b]).ok) continue;
        const spec = spanOf(b);
        if (spec && specific(b) && !specific(a))
          add(/maximum|max\.? limit|upper limit/i.test(label(b)) ? "max_limit"
            : /minimum|min\.? limit|lower limit/i.test(label(b)) ? "min_limit" : "compare", [a.id, b.id]);
      }
    const topology = resistorTopology(latest);
    for (const tool of applicableEngineeringTools(readings, audience)) {
      if (tool.id === "series" || tool.id === "parallel") {
        if (topology !== tool.id || readings.length !== 2 || readings.some(q => q.turn !== turns.length - 1)) continue;
      }
      if (tool.id === "convert") continue;
      const n = tool.inputs.length;
      function select(args: NumericObservation[]) {
        if (choices.length >= ENGINEERING_DISCOVERY_LIMITS.maxChoices) return;
        if (args.length === n) {
          if (tool.id === "power" && args.some(q => isRatedObservation(turns, q))) return;
          // A branch resistance is not the equivalent resistance of a network.
          if (tool.id === "current" && /\b(?:series|parallel)\b/i.test(latest)
            && readings.filter(q => calculateEngineering("convert", [q], "ohm").ok).length > 1) return;
          if (tool.id === "flow") {
            const span = spanOf(args[0]);
            if (!span || spanOf(args[1]) !== span) return;
            const local = readings.filter(r => spanOf(r) === span)
              .map(r => ({ ...r, start: r.start - span.start, end: r.end - span.start }));
            if (!timedVolumeOperands(span.text, local)) return;
          }
          if (asksForFaultEvidence && new Set(args.map(q => samples.get(q.id)?.numberedSite).filter(Boolean)).size > 1) return;
          if (tool.id === "ratio" && !shaftPairingConfirmed(turns, args[0], args[1])) return;
          if (tool.id === "ratio" && wantsRatio && args.some((q, i) =>
            new RegExp(i === 0 ? "\\boutput\\b" : "\\b(?:input|turbine)\\b", "i").test(label(q)))) return;
          if (calculateEngineering(tool.id, args, requestedUnit).ok)
            add(
              tool.id,
              args.map((a) => a.id),
            );
          return;
        }
        for (const q of readings) if (!q.spreadLimit && !args.includes(q)) select([...args, q]);
      }
      select([]);
    }
  }
  const comparison = requestedComparison(turns, readings, spans);
  if (comparison) {
    for (const step of comparison.steps) {
      const choice = [step.op, ...step.args].join(" ");
      if (!choices.includes(choice)) choices.unshift(choice);
    }
  }
  return { observationState, comparison, choices: choices.slice(0, ENGINEERING_DISCOVERY_LIMITS.maxChoices), readings, spans, ref, underLoad, spanOf, label, requestedUnit, qualitative };
}
