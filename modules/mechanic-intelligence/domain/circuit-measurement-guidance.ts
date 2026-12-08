import { asksForNetworkResistance } from "./resistor-topology";
import { matchCircuitApplication, retrieveCircuitPrinciple, reasonAboutCircuit, type CircuitTestState } from "./circuit-principle";
import type { ConsumerGuidance } from "./consumer-guidance";
import { measurementQuestionStem, measurementRevision, measurementStatements } from "./measurement-report";

import { resistanceSource } from "./electrical-circuit-sources";
import { circuitReportFacts } from "./circuit-report-facts";
import { reportedProbeComparison } from "./circuit-probe-report";
import { circuitTestPlan } from "./circuit-test-plan";
import { asksAboutCapacity, circuitMeasurementMethod, electricalReading, loaded, otherCircuit, requestsLimit, resistanceTest, unloaded } from "./circuit-measurement-method";

const uncertain = /\b(?:if|maybe|possibly|unsure|either|never|not|wasn['’]t|isn['’]t)\b/i;

// These statements add no second electrical reading. Preserve every other
// declarative clause so negation, a correction or a competing test stays visible.
const noSecondReading = /^(?:(?:the )?(?:positive|negative|feed|ground|return)(?:[- ]side)? path (?:is |was )?(?:still )?untested|(?:we have |there are )?no operating readings? on either (?:lead|side)|(?:fuel delivery|blower speed|cranking speed) is still low)[.!]?$/i;
// A second report may confirm the first without supplying any new operands.
const sameResult = /^(?:(?:the (?:shop|technician)|we|i) (?:got|obtained|recorded) the same result (?:again|a second time)|(?:a repeat|repeating (?:it|the test)) at the same (?:points|posts|load) (?:gave|produced) the same result)(?: during (?:slow )?cranking)?[.!]?$/i;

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
  const latestFacts = circuitReportFacts(latest, id);
  const facts = previous && !latestFacts.hasReport ? circuitReportFacts(scope, id) : latestFacts;
  if (method === "RESISTANCE") {
    const givenResistance = /(?:\b(?:ohms?|Ω)\s+resistors?\b|\bresistors?\b.{0,70}\b(?:rated|marked|specified)\b|\bshunt\b.{0,80}\bresistance (?:is|stays|remains)\b)/i.test(latest) &&
      !/ohmmeter|meter (?:set|on)|probe|continuity|energized ohms|(?:measur\w*|check\w*|test\w*) (?:the |its )?resistance/i.test(latest);
    if (givenResistance && (asksForNetworkResistance(observations) ||
        /\b(?:how (?:many volts|much voltage)|what voltage)\b/i.test(latest))) return;
    const plan = circuitTestPlan("energizedOhms");
    return {
      urgency: "UNDETERMINED", title: "Verify how resistance was measured",
      detail: "An ohmmeter supplies its own test current. External voltage makes the resistance reading unreliable and can damage the meter. Even a valid continuity reading leaves the path’s ability to carry operating current unverified.",
      nextTest: plan.nextTest, nextChecks: [plan.check],
      question: facts.load === "ENERGIZED" || facts.load === "OPERATING" ? undefined : "Was the circuit isolated and checked for voltage before the resistance reading?",
      sources: [resistanceSource],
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
    const plan = circuitTestPlan(facts.capacity === "FEED_CAPACITY" ? "capacityFeed" : facts.capacity === "RETURN_CAPACITY" ? "capacityReturn" : "capacityBoth");
    return { urgency: "UNDETERMINED", title: `Check the ${component} at operating current`,
      detail: "A continuity reading uses the meter’s small test current. " + plan.interpretation,
      nextTest: plan.nextTest, nextChecks: [plan.check], sources: [retrieveCircuitPrinciple(id).principle.source].map(source => ({ label: source.title, href: source.href })) };
  }
  if (method !== "LOADED_PATH" || !/volt|\b(?:v|mv|loss|drop|reading|meter|measured|current)\b|\d\s*v\b/i.test(scope)) return;
  if (facts.missingPoints || facts.uncertainLoad) {
    const plan = circuitTestPlan("unclear");
    const question = facts.missingPoints ? "Where were the two meter probes placed for this reading?"
      : "Was operating current flowing at the time of this measurement?";
    return { urgency: "UNDETERMINED", title: `Clarify the ${component} measurement`, detail: plan.interpretation,
      nextTest: plan.nextTest, question, sources: [] };
  }
  const current = measurementRevision(latest)?.text ?? latest;
  const statements = current.split(/(?<=[.!?])\s+/).map(part => part.trim())
    .filter(part => !part.endsWith("?") && !noSecondReading.test(part));
  if (statements.length === 2 && sameResult.test(statements[1]) && loaded.test(statements[0])) statements.pop();
  const observationsOnly = statements.join(" ");
  const report = measurementStatements(observationsOnly);
  const offline = unloaded.test(report);
  const hasOperatingLoad = (text: string) => loaded.test(text) || (id === "starter" && /\bduring (?:the |a )?(?:slow )?crank(?:ing)?\b/i.test(text));
  const onLoad = hasOperatingLoad(report);
  let state: CircuitTestState = "UNKNOWN";
  if (!uncertain.test(report) && offline !== onLoad) {
    if (offline && (facts.load === "UNLOADED" || facts.load === "ISOLATED")) state = "UNLOADED";
    if (onLoad && facts.load === "OPERATING") state = "UNDER_LOAD";
  }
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
  if (!comparison && state === "UNDER_LOAD" && !disputed
    && !/\b(?:assum\w*|hypothetical\w*|suppos\w*|but|however|or|other|different|correction)\b/i.test(report)) {
    comparison = reportedProbeComparison(id, statements, hasOperatingLoad);
  }
  const reasoning = reasonAboutCircuit(id, state, comparison);
  return { urgency: "UNDETERMINED", title: `Interpret the ${reasoning.component} circuit reading`,
    detail: reasoning.detail, nextTest: reasoning.nextTest, nextChecks: reasoning.nextChecks, question: reasoning.question, sources: reasoning.sources };
}
