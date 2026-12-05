import type { ConsumerGuidance } from "./consumer-guidance";
import { lineContext, transmission, otherCircuit, readLinePressureFacts, kPaPerUnit, pressureUnitLabels, pressureText, publicReading, type PressureUnit } from "./line-pressure-observations";
import { transmissionServiceEvidence } from "./mechanical-measurement-evidence";
import { measurementRevision } from "./measurement-report";

const evidence = transmissionServiceEvidence.linePressure;
const sources = [
  { label: "Ford line-pressure test example", href: evidence.source.url },
  { label: "NIST pressure unit conversions", href: "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9" },
];
export const pressureActions = ["REQUEST_PHYSICAL_GAUGE", "REQUEST_TARGET_OR_RANGE", "MATCH_OPERATING_POINT", "REQUEST_SERVICE_RANGE",
  "RANGE_MET_AT_TEST_POINT", "VERIFY_HYDRAULIC_CONTROL", "VERIFY_DELIVERY_AT_LOAD"] as const;
export type PressureAction = typeof pressureActions[number];

function magnitude(n: number, unit: PressureUnit) {
  const value = Math.abs(n);
  const places = unit === "mpa" || unit === "bar" ? 4 : 2;
  const rounded = Number(value.toFixed(places));
  return value > 0 && rounded === 0 ? `<${10 ** -places}` : String(rounded);
}

function deliveryAtLoad(readings: string, pressureReadings: ConsumerGuidance["pressureReadings"]): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Verify hydraulic delivery at the requested load", nextTest: "VERIFY_DELIVERY_AT_LOAD", pressureReadings,
    detail: readings + " Pressure at this test point leaves the volume delivered under another load unverified.",
    question: "What delivery measurement and conditions does the service procedure specify for this transmission at the affected load?", sources };
}

export function transmissionLinePressure(stem: string, prior?: string): ConsumerGuidance | undefined {
  const previous = prior?.split(/(?:^|\s)A[.)]\s+/i)[0].toLowerCase();
  const contextual = (s: string) => lineContext.test(s) && transmission.test(s);
  const refersToReading = /\b(?:this|that|the same) (?:gauge |pressure )?(?:reading|measurement|result)\b/.test(stem) && !/\d/.test(stem);
  if (otherCircuit.test(stem) || !(contextual(stem) || (previous && contextual(previous)
    && (refersToReading || /\b(?:gauge|gage|target|command|requested|sample|snapshot|line pressure|spec|range|specification)\b/.test(stem))))) return undefined;
  const revised = measurementRevision(stem)?.text;
  // Carry a value across turns only when the driver explicitly identifies the
  // same sample. A revision starts a new measurement record.
  const current = readLinePressureFacts(stem);
  const previousFacts = previous && contextual(previous) && !otherCircuit.test(previous) && !revised ? readLinePressureFacts(previous) : undefined;
  const isSameTestRange = current.suppliedRange && !current.command && !current.gauge;
  const suppliesMissingReading = previousFacts && current.matchedSample && (
    (previousFacts.command && !previousFacts.gauge && !current.command && current.gauge)
    || (previousFacts.gauge && !previousFacts.command && !current.gauge && current.command)
  );
  const confirmation = previousFacts && (refersToReading || isSameTestRange || suppliesMissingReading
    || (current.matchedSample && !/\b(?:psig?|bar|mpa|kpa)\b/.test(stem)));
  const facts = confirmation ? readLinePressureFacts(previous + ". " + stem) : current;
  const { command: target, gauge: actual, suppliedRange } = facts;
  const pressureReadings = { command: publicReading(target), gauge: publicReading(actual) };
  const readings = [target && `The controller requested ${pressureText(target)}.`, actual && `The gauge read ${pressureText(actual)}.`].filter(Boolean).join(" ");
  const ask = (nextTest: PressureAction, question: string): ConsumerGuidance => ({
    urgency: "UNDETERMINED", title: "Confirm the transmission pressure comparison", detail: readings || evidence.relationship,
    nextTest, pressureReadings, question, sources,
  });
  if (!actual) return ask("REQUEST_PHYSICAL_GAUGE", "What did a physical gauge at the transmission main-line port read, and in which units?");
  if (facts.intent === "DELIVERY_CAPACITY" && !suppliedRange) return deliveryAtLoad(readings, pressureReadings);
  if (facts.conflicting || !facts.hasOperatingPoint || (target && !facts.matchedSample)) {
    const question = target ? "Were these readings taken together in the same selected gear and load, at the fluid temperature specified for the test?"
      : "Which main-line port, selected gear, load and fluid temperature apply to the reported gauge reading?";
    return ask("MATCH_OPERATING_POINT", question);
  }
  if (!target && !facts.hasRange && facts.intent === "INTERPRET_PRESSURE")
    return ask("REQUEST_TARGET_OR_RANGE", "What pressure target did the controller request, or what gauge range does the service procedure specify for this test?");
  const requestedUnit = /\bin (kpa|mpa|bar|psi)\b/.exec(stem)?.[1] as PressureUnit | undefined;
  const display = requestedUnit ?? actual.unit;
  const displayUnit = pressureUnitLabels[display];
  const diff = target ? (actual.kPa - target.kPa) / kPaPerUnit[display] : undefined;
  const delta = diff === undefined ? "" : Math.abs(diff) < 1e-9 ? "The gauge matches the pressure command."
    : `The gauge is ${magnitude(diff, display)} ${displayUnit} ${diff < 0 ? "below" : "above"} the command.`;
  if (suppliedRange) {
    const { low, high } = suppliedRange;
    if (![low.kPa, high.kPa].every(Number.isFinite) || low.kPa >= high.kPa)
      return ask("REQUEST_SERVICE_RANGE", "What are the lower and upper gauge limits in the applicable transmission procedure?");
    const under = (low.kPa - actual.kPa) / kPaPerUnit[display];
    const over = (actual.kPa - high.kPa) / kPaPerUnit[display];
    const position = under > 1e-9 ? `${magnitude(under, display)} ${displayUnit} below` : over > 1e-9 ? `${magnitude(over, display)} ${displayUnit} above` : "within";
    const outside = under > 1e-9 || over > 1e-9;
    if (!outside && facts.intent === "DELIVERY_CAPACITY") {
      return deliveryAtLoad(readings + ` The gauge was within the supplied range of ${pressureText(low)} to ${pressureText(high)} at this operating point.`, pressureReadings);
    }
    return { urgency: "UNDETERMINED", title: `Gauge pressure is ${position} the supplied range`,
      detail: [readings, delta, `The supplied interval is ${pressureText(low)} to ${pressureText(high)} for this operating point.`].filter(Boolean).join(" "),
      nextTest: outside ? "VERIFY_HYDRAULIC_CONTROL" : "RANGE_MET_AT_TEST_POINT", pressureReadings,
      nextChecks: [outside
        ? "Verify the port, fluid temperature and gauge setup against the transmission procedure. If the deviation repeats, follow the unit’s hydraulic and pressure-control checks and repeat the same comparison after repair."
        : "This operating point meets the supplied range. If a shift complaint persists, review the measurements at the gear and load where the symptom occurs."], sources };
  }
  return { urgency: "UNDETERMINED", title: "Compare delivered transmission pressure with its service range",
    detail: [readings, delta, "A command-to-gauge difference alone cannot identify a failed component or establish a pressure fault."].filter(Boolean).join(" "),
    pressureReadings, nextTest: "REQUEST_SERVICE_RANGE", question: "What gauge pressure range does the service information give for this gear, load and fluid temperature?", sources };
}
