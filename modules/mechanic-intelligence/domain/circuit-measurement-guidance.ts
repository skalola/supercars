import { matchCircuitApplication, retrieveCircuitPrinciple, reasonAboutCircuit, type CircuitTestState } from "./circuit-principle";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";

import { circuitMeasurementMethod, electricalReading, loaded, otherCircuit, requestsLimit, resistanceTest, unloaded } from "./circuit-measurement-method";

const uncertain = /\b(?:if|maybe|possibly|unsure|either|never|not|wasn['’]t|isn['’]t)\b/i;

export function circuitMeasurementGuidance(observations: readonly string[]): ConsumerGuidance | undefined {
  const latest = measurementQuestionStem(observations.at(-1) ?? "");
  // Inherit the component only for a measurement follow-up in this investigation.
  const continuation = !matchCircuitApplication(latest) && (electricalReading.test(latest) || unloaded.test(latest) || loaded.test(latest) || resistanceTest.test(latest) || requestsLimit.test(latest));
  // A standalone question about another electrical device must not inherit this load.
  if (continuation && /\b(?:alternator|headlamp|headlight|window|wiper|sensor|injector|battery (?:test|voltage at rest)|other (?:car|vehicle))\b/i.test(latest)) return;
  const previous = continuation ? observations.slice(0, -1).reverse().find(text => matchCircuitApplication(measurementQuestionStem(text))) : undefined;
  const scope = previous ? measurementQuestionStem(previous) + ". " + latest : latest;
  if (otherCircuit.test(scope)) return;
  const id = matchCircuitApplication(scope);
  if (!id) return;
  const component = retrieveCircuitPrinciple(id).application.component;
  const method = circuitMeasurementMethod(component + " " + latest) ?? circuitMeasurementMethod(scope);
  if (method === "RESISTANCE") return {
    urgency: "UNDETERMINED", title: "Verify how resistance was measured",
    detail: "An ohmmeter supplies its own test current. External voltage makes the resistance reading unreliable and can damage the meter. Even a valid continuity reading leaves the path’s ability to carry operating current unverified.",
    nextChecks: ["Have the shop isolate the circuit as specified for the vehicle, verify zero voltage, then repeat the resistance measurement at the specified terminals."],
    question: "Was the circuit isolated and checked for voltage before the resistance reading?",
    sources: [{ label: "Fluke resistance measurement guide", href: "https://www.fluke.com/en/learn/blog/digital-multimeters/how-to-measure-resistance" }],
  };
  if (method === "SERVICE_SPECIFICATION") return {
    urgency: "UNDETERMINED", title: "Identify the circuit before selecting a limit",
    detail: `The applicable voltage-drop limit depends on the fitted ${component} circuit, test points and operating load.`,
    question: "Which vehicle, installed component and test path does the service information cover?",
    sources: [],
  };
  if (method !== "LOADED_PATH" || !/volt|\b(?:v|mv|loss|drop|reading|meter|measured|current)\b|\d\s*v\b/i.test(scope)) return;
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
