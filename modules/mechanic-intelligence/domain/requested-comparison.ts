// Interpret two scalar observations only when the report identifies the reference
// or the denominator convention. A consistent unit alone cannot bind test sites.
import {calculateEngineering} from "./engineering-tools";
import {canonicalUnit, measurementUnits} from "./engineering-units";
import type {NumericObservation} from "./engineering-perception";
import type {Span} from "./engineering-plan-options";
import {measurementSample, separateSamples} from "./measurement-sample";

type Operation = "compare" | "min_limit" | "max_limit" | "deviation" | "imbalance";
type Comparison = { steps: {op: Operation; args: string[]; unit?: string}[]; unresolved?: string };

function suppliedRole(prefix: string): Operation | undefined {
  const reference = /\b(minimum|maximum|upper limit|lower limit|nominal(?: value)?|target|reference(?: value)?)\s*(?:(?:is|was|of|at|equals|:)\s*)?$/i.exec(prefix)?.[1]?.toLowerCase();
  if (!reference) return;
  if (reference === "maximum" || reference === "upper limit") return "max_limit";
  if (reference === "minimum" || reference === "lower limit") return "min_limit";
  return "compare";
}

export function requestedComparison(turns: readonly string[], readings: NumericObservation[], spans: Span[]): Comparison | undefined {
  if (readings.length !== 2 || readings.some(q => q.turn !== turns.length - 1 || q.spreadLimit || q.seriesPosition)) return;
  const report = turns.at(-1) ?? "", question = spans.at(-1)?.text ?? "";
  if (!question.endsWith("?") || /\b(?:safe|unsafe|drive|repair|replace|diagnos\w*|fault|cause|why|otherwise|instead|other|unrelated|unknown|uncertain|suspect|roughly|approximate\w*|about|different|yesterday|cold|hot)\b/i.test(report)) return;
  if (!calculateEngineering("difference",readings).ok) return;
  const samples = readings.map(q => measurementSample(turns,q));
  if (separateSamples(samples[0],samples[1])) return;
  const source = readings.map(q => spans.find(s => s.turn === q.turn && s.start <= q.start && q.end <= s.start + s.text.length));
  if (!source[0] || !source[1] || source.some(s => s?.text.endsWith("?") || /\b(?:wrong|unsure|disagree\w*|uncertain|unconfirmed|might|may|hypothetical|incorrect)\b/i.test(s?.text ?? ""))) return;
  const prefixes = readings.map((q,i) => {
    const span = source[i]!;
    const preceding = i && source[0] === span ? readings[0].end : span.start;
    return report.slice(preceding,q.start);
  });
  // The reference's physical site must match the measured site when both are named.
  const sites = (s: string): string[] => s.toLowerCase().match(/\b(?:inlet|outlet|upstream|downstream|left|right|front|rear|feed|return)\b/g) ?? [];
  const roles = prefixes.map(suppliedRole);
  const percent = /\bpercent(?:age)?\b|%/i.test(question);
  if (!roles[0] && !roles[1]) {
    const byLarger = /\b(?:divid(?:e|ed|ing) (?:it )?by|over|relative to) (?:the )?(?:larger|higher|greater)(?: of the two)? (?:reading|measurement|value)/i.test(report);
    if (!percent || !byLarger || !/\b(?:absolute|unsigned) difference\b/i.test(report) || /\b(?:not|never|rather than|instead|smaller|mean|average)\b/i.test(report)) return;
    if (!calculateEngineering("imbalance",readings).ok) return;
    return {steps:[{op:"imbalance",args:readings.map(q=>q.id),unit:"%"}]};
  }
  if (roles[0] && roles[1]) return;
  const referenceIndex = roles[0] ? 0 : 1, measuredIndex = 1 - referenceIndex;
  const role = roles[referenceIndex]!;
  const [measurement, reference] = [readings[measuredIndex], readings[referenceIndex]];
  if (sites(prefixes[referenceIndex]).some(s=>!sites(prefixes[measuredIndex]).includes(s))) return;
  const [m, r] = [samples[measuredIndex], samples[referenceIndex]];
  if (m.bank && r.bank && m.bank !== r.bank || m.numberedSite && r.numberedSite && m.numberedSite !== r.numberedSite || m.shaft && r.shaft && m.shaft !== r.shaft) return;
  if (/\b(?:not|unconfirmed|expected|might|may|if|without|no)\b/i.test(source[referenceIndex]!.text)) return;
  if (role !== "compare" && !/\b(?:limit|meet|pass|fail|margin|acceptable|exceed|above|below|within)\b/i.test(question)) return;
  if (role === "compare" && !percent) return;
  if (percent && (!/\b(?:nominal|reference|target|deviation|maximum|minimum)\b/i.test(question)
    || !/\b(?:deviat\w*|differ\w*|above|below|margin|off)\b/i.test(question)
    || /\b(?:average|larger|smaller|higher|lower) (?:reading|measurement|value)\b/i.test(question))) return;
  const wantsDelta = !percent || /\bboth\b|\b(?:and|plus) (?:the )?(?:percent|absolute|signed|difference|deviation|margin)/i.test(question);
  const args = [measurement.id,reference.id];
  const comparison: Comparison = {steps:[]};
  if (wantsDelta || role !== "compare") {
    const unit = measurementUnits.find(u => question.includes(" " + u + " and") || question.includes(" " + u + " plus"));
    const target = unit ? canonicalUnit(unit) ?? undefined : undefined;
    if (!calculateEngineering("difference",[measurement,reference],target).ok) return;
    comparison.steps.push({op:role,args,unit:target});
  }
  if (percent) {
    if (calculateEngineering("deviation",[measurement,reference]).ok)
      comparison.steps.push({op:"deviation",args,unit:"%"});
    else if (comparison.steps.length) comparison.unresolved = reference.value === 0
      ? "Percentage deviation is undefined because the supplied reference is zero."
      : "A percentage deviation is unsupported on this measurement scale.";
  }
  return comparison.steps.length ? comparison : undefined;
}
