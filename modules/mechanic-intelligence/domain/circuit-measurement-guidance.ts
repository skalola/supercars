import { matchCircuitApplication, retrieveCircuitPrinciple, reasonAboutCircuit, type CircuitTestState } from "./circuit-principle";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";

import { circuitTestPlan } from "./circuit-test-plan";
import { asksAboutCapacity, circuitMeasurementMethod, electricalReading, loaded, otherCircuit, requestsLimit, resistanceTest, unloaded } from "./circuit-measurement-method";

const uncertain = /\b(?:if|maybe|possibly|unsure|either|never|not|wasn['’]t|isn['’]t)\b/i;

// These statements add no second electrical reading. Preserve every other
// declarative clause so negation, a correction or a competing test stays visible.
const noSecondReading = /^(?:(?:the )?(?:positive|negative|feed|ground|return)(?:[- ]side)? path (?:is |was )?(?:still )?untested|(?:we have |there are )?no operating readings? on either (?:lead|side)|(?:fuel delivery|blower speed|cranking speed) is still low)[.!]?$/i;
const returnEndpoints = /\bfrom (?:the )?(?:(?:starter|motor|pump|electric fuel pump) )?(?:housing|case|ground (?:pin|terminal)) to (?:the )?(?:negative battery post|battery negative (?:post|terminal))\b/i;
const returnWithinLimit = /^(?:the |its )?(?:loss|drop|reading) (?:was |is )?within (?:the )?(?:(?:vehicle|factory|specified|oem|maker['’]s|manufacturer['’]s) )?(?:return[- ]side )?(?:limit|specification)(?: at the specified current)?[.!]?$/i;

export function circuitMeasurementGuidance(observations: readonly string[]): ConsumerGuidance | undefined {
  const latest = measurementQuestionStem(observations.at(-1) ?? "");
  // Inherit the component only for a measurement follow-up in this investigation.
  const continuation = !matchCircuitApplication(latest) && (electricalReading.test(latest) || unloaded.test(latest) || loaded.test(latest) || resistanceTest.test(latest) || requestsLimit.test(latest) || asksAboutCapacity(latest));
  // A standalone question about another electrical device must not inherit this load.
  if (continuation && /\b(?:alternator|headlamp|headlight|window|wiper|sensor|injector|battery (?:test|voltage at rest)|other (?:car|vehicle))\b/i.test(latest)) return;
  const previous = continuation ? observations.slice(0, -1).reverse().find(text => matchCircuitApplication(measurementQuestionStem(text))) : undefined;
  const scope = previous ? measurementQuestionStem(previous) + ". " + latest : latest;
  if (otherCircuit.test(scope)) return;
  const id = matchCircuitApplication(scope);
  if (!id) return;
  const component = retrieveCircuitPrinciple(id).application.component;
  const method = previous && asksAboutCapacity(latest) && resistanceTest.test(previous)
    ? circuitMeasurementMethod(scope)
    : circuitMeasurementMethod(component + " " + latest) ?? circuitMeasurementMethod(scope);
  if (method === "RESISTANCE") {
    const plan = circuitTestPlan("energizedOhms");
    return {
      urgency: "UNDETERMINED", title: "Verify how resistance was measured",
      detail: "An ohmmeter supplies its own test current. External voltage makes the resistance reading unreliable and can damage the meter. Even a valid continuity reading leaves the path’s ability to carry operating current unverified.",
      nextTest: plan.nextTest, nextChecks: [plan.check],
      question: "Was the circuit isolated and checked for voltage before the resistance reading?",
      sources: [{ label: "Fluke resistance measurement guide", href: "https://www.fluke.com/en/learn/blog/digital-multimeters/how-to-measure-resistance" }],
    };
  }
  if (method === "SERVICE_SPECIFICATION") {
    const plan = circuitTestPlan("missingSpec");
    return {
      urgency: "UNDETERMINED", title: "Identify the circuit before selecting a limit",
      detail: `The applicable voltage-drop limit depends on the fitted ${component} circuit, test points and operating load.`,
      nextTest: plan.nextTest, nextChecks: [plan.check],
      question: "Which vehicle, installed component and test path does the service information cover?",
      sources: [],
    };
  }
  if (method === "LOADED_PATH" && asksAboutCapacity(latest) && resistanceTest.test(scope)) {
    const feed = /\b(?:feed|positive)\b/i.test(scope);
    const ground = /\b(?:ground|return|negative)\b/i.test(scope);
    const plan = circuitTestPlan(feed === ground ? "capacityBoth" : feed ? "capacityFeed" : "capacityReturn");
    return { urgency: "UNDETERMINED", title: `Check the ${component} at operating current`,
      detail: "A continuity reading uses the meter’s small test current. " + plan.interpretation,
      nextTest: plan.nextTest, nextChecks: [plan.check], sources: [retrieveCircuitPrinciple(id).principle.source].map(source => ({ label: source.title, href: source.href })) };
  }
  if (method !== "LOADED_PATH" || !/volt|\b(?:v|mv|loss|drop|reading|meter|measured|current)\b|\d\s*v\b/i.test(scope)) return;
  const current = measurementRevision(latest)?.text ?? latest;
  const statements = current.split(/(?<=[.!?])\s+/).map(part => part.trim())
    .filter(part => !part.endsWith("?") && !noSecondReading.test(part));
  const observationsOnly = statements.join(" ");
  const report = measurementStatements(observationsOnly);
  const offline = unloaded.test(report);
  const hasOperatingLoad = (text: string) => loaded.test(text) || (id === "starter" && /\bduring (?:the |a )?(?:slow )?crank(?:ing)?\b/i.test(text));
  const onLoad = hasOperatingLoad(report);
  let state: CircuitTestState = "UNKNOWN";
  if (!uncertain.test(report) && offline !== onLoad) state = offline ? "UNLOADED" : "UNDER_LOAD";
  // Accept an explicit technician comparison, never classify a bare number or borrow
  // a limit from another vehicle. Competing sides or readings need clarification.
  const matches = [...report.matchAll(/\b(feed|power|positive|ground|return|negative)(?:[- ]side)? (?:voltage )?(?:drop|loss) (?:was |is )?(above|within) (?:the )?(?:vehicle(?:'s|’s)? |manufacturer(?:'s|’s)? |oem |factory |specified )?(?:spec(?:ification)?|limit)\b/gi)];
  const mixedReport = /[;,]|[.!?]\s+\S|\b(?:but|or|however|unless|instead|except|another|different|hypothetical(?:ly)?|suppose)\b/i.test(observationsOnly);
  const disputed = /\b(?:no|denies|denied|without|unlikely|doubt|didn['’]t|could|might|would|assume|whether)\b/i.test(report);
  const finding = !mixedReport && !disputed && matches.length === 1 ? matches[0] : undefined;
  let comparison = finding ? {
    side: /^(?:ground|return|negative)$/i.test(finding[1]) ? "return" as const : "feed" as const,
    result: /^above$/i.test(finding[2]) ? "ABOVE_LIMIT" as const : "WITHIN_LIMIT" as const,
  } : undefined;
  // Allow a probe description followed immediately by its result. Keep the load,
  // endpoints and comparison together and reject competing readings or qualifications.
  if (!comparison && state === "UNDER_LOAD" && statements.length === 2 && !disputed
    && !/\b(?:assum\w*|hypothetical\w*|suppos\w*|but|however|or|other|different|correction|above|exceed\w*|positive|feed)\b/i.test(report)
    && returnEndpoints.test(statements[0]) && hasOperatingLoad(statements[0]) && returnWithinLimit.test(statements[1])) {
    comparison = { side: "return", result: "WITHIN_LIMIT" };
  }
  const reasoning = reasonAboutCircuit(id, state, comparison);
  return { urgency: "UNDETERMINED", title: `Interpret the ${reasoning.component} circuit reading`,
    detail: reasoning.detail, nextTest: reasoning.nextTest, nextChecks: reasoning.nextChecks, question: reasoning.question, sources: reasoning.sources };
}
