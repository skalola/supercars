import type { ConsumerGuidance } from "./consumer-guidance";
import { otherCircuit } from "./circuit-principle";
import { circuitTestPlan, pathComparisonPlan } from "./circuit-test-plan";
import { electricalCircuitSources } from "./electrical-circuit-sources";
import { measurementQuestionStart, splitMeasurementInquiry } from "./measurement-report";
import { voltagePattern, voltsFromReading } from "./voltage-reading";

const source = electricalCircuitSources.flukeCircuitDrop;
const sources = [{ label: source.title, href: source.href }];
const terminal = /\b(battery (?:positive|negative)(?: (?:post|terminal))?|(?:positive|negative) battery (?:post|terminal)|(?:supply|feed|alternator output|return|ground) (?:stud|pin|post|terminal))\s*(?:(?:is at|was at|is|was|at|reads?|measures?|measured)\s*|[:=]\s*)?$/i;
type Reading = { label: string; volts: number };

// Direction follows the named circuit path even when readings arrive in reverse order.
function directedPath(a: Reading, b: Reading) {
  const battery = /battery/i.test(a.label) ? a : b;
  const device = battery === a ? b : a;
  if (!/battery/i.test(battery.label) || /battery/i.test(device.label)) return;
  if (/positive/i.test(battery.label)) {
    if (/^(?:feed|supply)/i.test(device.label)) return { from: battery, to: device, path: "feed" };
    if (/^alternator output/i.test(device.label)) return { from: device, to: battery, path: "output" };
  } else if (/^(?:ground|return)/i.test(device.label)) return { from: device, to: battery, path: "return" };
}

const uncertain = /\b(?:if|maybe|either|or|suppose|assum\w*|expect\w*|should|could|would|might|possibly|approximately|about|estimated|hypothetical|nominal|instead|unsure|not|never|unknown|no longer|didn['’]t|wasn['’]t)\b|[<>~±]/i;
const sharedReference = /\b(?:same|common) (?:(?:battery negative|negative battery|ground|chassis)(?: post| terminal) ?)?reference\b|\b(?:both|each) (?:measured )?(?:relative|referenced) to (?:the )?(?:same )?(?:battery negative|negative battery|chassis)(?: post| terminal)?\b/i;
const simultaneous = /\b(?:simultaneously|at (?:the )?same (?:instant|time)|simultaneous readings)\b/i;
const differentEvent = /\b(?:yesterday|today|earlier|later|before|after|another|different|separately|sequential\w*|unloaded|no load|zero load|at rest|without (?:a )?load|disconnected|unplugged)\b/i;

function clarify(detail: string, question: string): ConsumerGuidance {
  return { urgency: "UNDETERMINED", title: "Match the two terminal readings", detail, question, sources };
}

function terminalDifference(segments: readonly string[], question: string): ConsumerGuidance | undefined {
  if (!/\b(?:drop|difference|loss|lost)\b/i.test(question) || /\b(?:limit|maximum|acceptable|replace|failed)\b/i.test(question)) return;
  const report = segments.join(" ");
  const measured = segments.filter(segment => [...segment.matchAll(voltagePattern)].length > 0);
  // Both operands and their shared test conditions must belong to one observation.
  const event = measured.length === 1 ? measured[0] : "";
  const hits = [...report.matchAll(voltagePattern)];
  if (hits.length !== 2) return;
  const readings: Reading[] = [];
  for (const hit of hits) {
    const label = terminal.exec(report.slice(0, hit.index))?.[1];
    if (!label) return;
    const volts = voltsFromReading(hit[0]);
    // This interpreter is scoped to conventional low-voltage accessory circuits.
    if (!Number.isFinite(volts) || Math.abs(volts) > 18) return;
    readings.push({ label: label.toLowerCase(), volts });
  }
  const path = directedPath(readings[0], readings[1]);
  if (!path) return;
  if (uncertain.test(report)) return clarify("Both terminal voltages must be actual measurements.", "What did the meter read at each terminal during the test?");
  const requestedSide = /\b(feed|supply|ground|return|output)(?:[- ]side| path)? (?:voltage )?(?:drop|loss)\b/i.exec(question)?.[1]?.toLowerCase();
  const requestedPath = requestedSide === "ground" ? "return" : requestedSide === "supply" ? "feed" : requestedSide;
  if (requestedPath && requestedPath !== path.path) {
    return clarify(`The two named terminals span the ${path.path} path.`, "Which two terminals bound the path you want to evaluate?");
  }
  if (!sharedReference.test(event) || (report.match(/\b(?:relative to|referenced to|with respect to)\b/gi) ?? []).length > 1) {
    return clarify("A voltage measured against one reference cannot be directly subtracted from a voltage measured against another.",
      "Were both readings relative to the same reference point?");
  }
  if (differentEvent.test(report)) {
    return clarify("Readings from different operating points can include a change in supply voltage or load.",
      "What did both terminals read at the same instant during the same loaded test?");
  }
  const difference = Number((path.from.volts - path.to.volts).toPrecision(12));
  if (!Number.isFinite(difference)) return;
  if (!simultaneous.test(event)) {
    if (/\b(?:while cranking|with (?:a |the )?(?:charging |operating )?load applied|under (?:a |the )?(?:steady|constant) load)\b/i.test(event)) {
      return { urgency: "UNDETERMINED", title: `Compare the ${path.path}-path endpoints`,
        detail: `The ${path.from.label} and ${path.to.label} bound this path. Their reported readings differ by ${difference} V in that direction. That represents the path drop only if both readings describe the same operating point.`,
        question: "Were the two readings captured together under that load?", sources };
    }
    return clarify("The readings use a common reference, but their timing is unclear.",
      "Were both terminal voltages recorded at the same instant under the same load?");
  }
  return { urgency: "UNDETERMINED", title: `Signed ${path.path}-path drop: ${difference} V`,
    detail: `From the ${path.from.label} to the ${path.to.label}, the two simultaneous readings give ${path.from.volts} V minus ${path.to.volts} V = ${difference} V. Compare that value with the service limit only if the readings were taken under the prescribed load.`, sources };
}

const sideResult = /^(?:the )?(feed|return|ground|positive)(?:[- ]side)? (?:voltage )?(?:drop|loss) (?:is |was )?(above|exceeds|within|meets) (the (?:(?:service|factory|oem|specified) )?(?:limit|specification)|it)$/i;

function pairedPathCheck(report: string, question: string): ConsumerGuidance | undefined {
  if (!/\b(?:path|side|localiz\w*)\b/i.test(question) || !/\b(?:check\w*|test\w*|localiz\w*|inspect\w*|trac\w*|exceed\w*)\b/i.test(question)) return;
  const loaded = /^(?:update:\s*)?(?:under|at) (?:the )?(?:(?:same|steady|specified|operating|full) )?(?:(?:blower|motor|pump|starter|wiper|fan) )?load[, ]+(.+?)[.!]?$/i.exec(report.trim());
  if (!loaded || differentEvent.test(report)) return;
  const clauses = loaded[1].split(/\s+(?:but|and)\s+|[.]\s+/i);
  if (clauses.length !== 2) return;
  const first = sideResult.exec(clauses[0]);
  if (!first || /^it$/i.test(first[3])) return;
  const sideOf = (name: string) => /feed|positive/i.test(name) ? "feed" as const : "return" as const;
  const firstSide = sideOf(first[1]);
  const firstAbove = /above|exceeds/i.test(first[2]);
  const missing = /^I (?:did not|didn['’]t) measure the (feed|positive|return|ground)(?:[- ]side)? drop$/i.exec(clauses[1]);
  if (missing && sideOf(missing[1]) !== firstSide && !firstAbove) {
    const plan = circuitTestPlan(pathComparisonPlan(firstSide, "WITHIN_LIMIT"));
    return { urgency: "UNDETERMINED", title: `Check the unmeasured ${sideOf(missing[1])} path`,
      detail: `The ${firstSide} drop met the reported limit. The ${sideOf(missing[1])} drop is unknown, so the measurements do not identify an excessive loss.`,
      nextTest: plan.nextTest, nextChecks: [plan.check], sources };
  }
  const second = sideResult.exec(clauses[1]);
  if (!second || sideOf(second[1]) === firstSide) return;
  const secondAbove = /above|exceeds/i.test(second[2]);
  if (firstAbove === secondAbove) {
    return { urgency: "UNDETERMINED", title: firstAbove ? "Both paths exceeded their limits" : "Both paths met their limits",
      detail: firstAbove ? "The measurements implicate both paths under the reported load. Localize each loss under that load before assigning a component fault."
        : "Neither path showed an excessive drop under the reported load. Check whether the symptom was present during that test.", sources };
  }
  const side = firstAbove ? firstSide : sideOf(second[1]);
  const plan = circuitTestPlan(pathComparisonPlan(side, "ABOVE_LIMIT"));
  return { urgency: "UNDETERMINED", title: `Localize the loaded ${side}-side loss`,
    detail: `The reported ${side}-side drop exceeds its limit. The other path met its limit during the same test.`,
    nextTest: plan.nextTest, nextChecks: [plan.check], sources };
}

export function voltagePathGuidance(observations: readonly string[]): ConsumerGuidance | undefined {
  if (observations.some(text => otherCircuit.test(text) || /\b(?:PWM|modulated|regulated|signal (?:feed|return)|sensor (?:feed|return)|reference circuit)\b/i.test(text))) return;
  const segments = splitMeasurementInquiry(observations.at(-1) ?? "");
  const question = segments.at(-1) ?? "";
  if (!question.endsWith("?") && !measurementQuestionStart.test(question)) return;
  const reports = segments.slice(0, -1);
  if (reports.some(text => text.endsWith("?") || measurementQuestionStart.test(text))) return;
  return terminalDifference(reports, question) ?? pairedPathCheck(reports.join(" "), question);
}
