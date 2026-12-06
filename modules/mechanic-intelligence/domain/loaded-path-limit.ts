import { amperesFromReading, measuredCurrent as current, measuredDrop as voltage } from "./circuit-reading-units";
import type { ConsumerGuidance } from "./consumer-guidance";
import { loadedPathPrinciple } from "./circuit-principle";
import { voltsFromReading } from "./voltage-reading";

const path = String.raw`(?<path>(?:(?:front|rear|cabin) )?(?:wiper(?: motor)?|washer pump|blower(?: motor)?|cooling fan|radiator fan|fuel pump) (?:feed|supply|ground|return) path)`;
const criterion = new RegExp(String.raw`^for the ${path}, the maximum (?:voltage )?drop at ${current} is ${voltage}\.?$`, "i");
const pathMaximum = new RegExp(String.raw`^the ${path} (?:allows|must drop) no more than ${voltage} at ${current}\.?$`, "i");
const observation = new RegExp(String.raw`^(?:i|we) (?:measured|recorded) ${voltage} across the ${path}(?: at ${current})?\.?$`, "i");
const loadFirst = new RegExp(String.raw`^with ${current} flowing, (?:i|we) (?:measured|recorded) ${voltage} across the ${path}\.?$`, "i");
const comparison = /^(?:does (?:the|this) (?:voltage )?drop exceed the (?:limit|maximum)|is (?:the|this) (?:voltage )?drop within the (?:limit|maximum))\?$/i;

function pathReading(match: RegExpExecArray | null) {
  if (!match?.groups) return;
  const { path, drop, amps, unit } = match.groups;
  const volts = voltsFromReading(drop);
  const amperes = amperesFromReading(amps, unit);
  if (!Number.isFinite(volts) || volts > 18 || (amperes !== undefined && !Number.isFinite(amperes))) return;
  return { path: path.toLowerCase().replace(" supply path", " feed path").replace(" ground path", " return path"), volts, amperes };
}

export function loadedPathLimit(reference: string, inquiry: string, followUp?: string): ConsumerGuidance | undefined {
  const spec = pathReading(criterion.exec(reference.trim()) ?? pathMaximum.exec(reference.trim()));
  if (!spec?.amperes) return;
  const clauses = inquiry.trim().split(/\.\s+(?=(?:does|is)\b)/i);
  if (clauses.length !== 2 || !comparison.test(clauses[1])) return;
  const readMeasurement = (text: string) => pathReading(observation.exec(text) ?? loadFirst.exec(text));
  let measured = readMeasurement(clauses[0]);
  if (!measured || measured.path !== spec.path) return;
  if (followUp !== undefined) {
    if (measured.amperes === spec.amperes) return;
    measured = readMeasurement(followUp.trim());
    if (!measured || measured.path !== spec.path) return;
  }
  const source = loadedPathPrinciple.source;
  const common = { topic: "MEASUREMENT", urgency: "UNDETERMINED", sources: [{ label: source.title, href: source.href }] } as const;
  if (measured.amperes !== spec.amperes) {
    return { ...common, title: "Measure the drop at the specified current",
      detail: `The supplied maximum of ${spec.volts} V applies to the ${spec.path} at ${spec.amperes} A.`,
      question: `What voltage drop was measured across that path at ${spec.amperes} A?` };
  }
  const excess = Number((measured.volts - spec.volts).toPrecision(12));
  return { ...common, title: excess > 0 ? `${excess} V above the supplied maximum` : "Meets the supplied maximum",
    detail: `At ${spec.amperes} A the ${measured.path} dropped ${measured.volts} V against the supplied maximum of ${spec.volts} V. This comparison applies to that path under that load.` };
}
