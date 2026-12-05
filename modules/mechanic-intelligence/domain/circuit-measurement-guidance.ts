import { matchCircuitApplication, reasonAboutCircuit, type CircuitTestState } from "./circuit-principle";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";

const electricalReading = /\b(?:volt(?:age)?[- ]drop|voltage|battery volts?|\d+(?:\.\d+)?\s*(?:v|volts?)\b|(?:power|feed|positive|negative|ground|return)(?:[- ]side)?[- ](?:loss|drop))\b/i;
const unloaded = /\b(?:unplugged|disconnected|open[- ]circuit|with(?:out| no) (?:a |the )?load|no current|unloaded)\b/i;
const loaded = /\b(?:under (?:the specified |specified )?load|drawing current|carrying current|current (?:was |is )?flowing)\b/i;
const uncertain = /\b(?:if|maybe|possibly|unsure|either|never|not|wasn['’]t|isn['’]t)\b/i;
const otherCircuit = /\b(?:high[- ]voltage|traction|starter[- ]generator|jump[- ]starter|starter (?:battery|fluid)|hybrid starter|mechanical (?:fuel )?pump|high[- ]pressure (?:fuel )?pump|hpfp|blower (?:door|resistor)|airbag|pyrotechnic|(?:24|48|400|800)[- ]?(?:v|volts?))\b/i;

export function circuitMeasurementGuidance(observations: readonly string[]): ConsumerGuidance | undefined {
  const latest = measurementQuestionStem(observations.at(-1) ?? "");
  // Inherit the component only for a measurement follow-up in this investigation.
  const continuation = !matchCircuitApplication(latest) && (electricalReading.test(latest) || unloaded.test(latest) || loaded.test(latest));
  // A standalone question about another electrical device must not inherit this load.
  if (continuation && /\b(?:alternator|headlamp|headlight|window|wiper|sensor|injector|battery (?:test|voltage at rest)|other (?:car|vehicle))\b/i.test(latest)) return;
  const previous = continuation ? observations.slice(0, -1).reverse().find(text => matchCircuitApplication(measurementQuestionStem(text))) : undefined;
  const scope = previous ? measurementQuestionStem(previous) + ". " + latest : latest;
  if (otherCircuit.test(scope) || !electricalReading.test(scope)) return;
  const id = matchCircuitApplication(scope);
  if (!id) return;
  const current = measurementRevision(latest)?.text ?? latest;
  const report = measurementStatements(current);
  const offline = unloaded.test(report);
  const onLoad = loaded.test(report);
  let state: CircuitTestState = "UNKNOWN";
  if (!uncertain.test(report) && offline !== onLoad) state = offline ? "UNLOADED" : "UNDER_LOAD";
  // Accept an explicit technician comparison, never classify a bare number or borrow
  // a limit from another vehicle. Competing sides or readings need clarification.
  const matches = [...report.matchAll(/\b(feed|power|positive|ground|return|negative)(?:[- ]side)? (?:voltage )?(?:drop|loss) (?:was |is )?(above|within) (?:the )?(?:vehicle(?:'s|’s)? |manufacturer(?:'s|’s)? |oem |factory |specified )?(?:spec(?:ification)?|limit)\b/gi)];
  const mixedReport = /[;,]|[.!?]\s+\S|\b(?:but|or|however|unless|instead|except|another|different|hypothetical(?:ly)?|suppose)\b/i.test(current.trim());
  const disputed = /\b(?:no|denies|denied|without|unlikely|doubt|didn['’]t|could|might|would|assume|whether)\b/i.test(report);
  const finding = !mixedReport && !disputed && matches.length === 1 ? matches[0] : undefined;
  const comparison = finding ? {
    side: /^(?:ground|return|negative)$/i.test(finding[1]) ? "return" as const : "feed" as const,
    result: /^above$/i.test(finding[2]) ? "ABOVE_LIMIT" as const : "WITHIN_LIMIT" as const,
  } : undefined;
  const reasoning = reasonAboutCircuit(id, state, comparison);
  return { urgency: "UNDETERMINED", title: `Interpret the ${reasoning.component} circuit reading`,
    detail: reasoning.detail, nextChecks: reasoning.nextChecks, question: reasoning.question, sources: reasoning.sources };
}
