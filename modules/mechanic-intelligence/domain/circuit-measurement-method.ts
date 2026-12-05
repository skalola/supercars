import { loadedPathPrinciple, matchCircuitApplication, otherCircuit } from "./circuit-principle";

import { circuitReportFacts, loaded, requestedCapacity, unloaded } from "./circuit-report-facts";
export { loaded, unloaded } from "./circuit-report-facts";

export const electricalReading = /\b(?:volt(?:age)?[- ]drop|voltmeter|voltage|battery volts?|\d+(?:\.\d+)?\s*(?:v|volts?)\b|(?:power|feed|positive|negative|ground|return)(?:[- ]side)?[- ](?:loss|drop))\b/i;
export { otherCircuit } from "./circuit-principle";

// A resistance reading and suspected excess resistance in a loaded path are different evidence requests.
export const resistanceTest = /\b(?:ohm(?:s|meter)?|continuity (?:reading|check|tester|test)|(?:measur\w*|check\w*|test\w*|record\w*) (?:the )?resistance|resistance (?:test|reading|measurement|mode))\b|Ω/i;
export const requestsLimit = /\b(?:what(?:'s| is)?|which|give me|need|looking for)\b[^.?!]{0,80}\b(?:factory|oem|specified|allowable|permitted|acceptable|maximum)\b[^.?!]{0,60}\b(?:drop|loss|millivolts?|limit|value)\b/i;

export const returnProbePath = /\b(?:housing|case|ground (?:pin|terminal))\b[^.?!]{0,32}\b(?:negative (?:battery )?post|battery negative)\b/i;
export function asksAboutCapacity(text: string) {
  return requestedCapacity(text) !== undefined;
}

export function circuitMeasurementMethod(text: string) {
  if (otherCircuit.test(text) || !matchCircuitApplication(text)) return;
  if (requestsLimit.test(text)) return "SERVICE_SPECIFICATION";
  if (resistanceTest.test(text)) {
    const facts = circuitReportFacts(text);
    if (facts.load === "ENERGIZED" || facts.load === "OPERATING" || facts.uncertainLoad || !facts.capacity) return "RESISTANCE";
    return "LOADED_PATH";
  }
  if (electricalReading.test(text) || unloaded.test(text) || loaded.test(text) || returnProbePath.test(text) || asksAboutCapacity(text)
    || /\b(?:power|supply|feed|return|ground|path)[- ](?:path )?loss\b/i.test(text)) return "LOADED_PATH";
}

export function circuitChapterKey(inquiry: string) {
  const method = circuitMeasurementMethod(inquiry);
  if (method === "RESISTANCE") return "resistance-test-power-state";
  return method === "LOADED_PATH" ? loadedPathPrinciple.reviewClaim.key : null;
}
