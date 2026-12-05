import { loadedPathPrinciple, matchCircuitApplication } from "./circuit-principle";

export const electricalReading = /\b(?:volt(?:age)?[- ]drop|voltage|battery volts?|\d+(?:\.\d+)?\s*(?:v|volts?)\b|(?:power|feed|positive|negative|ground|return)(?:[- ]side)?[- ](?:loss|drop))\b/i;
export const unloaded = /\b(?:unplugged|disconnected|open[- ]circuit|with(?:out| no) (?:a |the )?load|no current|unloaded)\b/i;
export const loaded = /\b(?:(?:under|at) (?:the specified |specified )?load|drawing current|carrying current|current (?:was |is )?flowing)\b/i;
export const otherCircuit = /\b(?:high[- ]voltage|traction|starter[- ]generator|jump[- ]starter|starter (?:battery|fluid)|hybrid starter|mechanical (?:fuel )?pump|high[- ]pressure (?:fuel )?pump|hpfp|blower (?:door|resistor)|airbag|pyrotechnic|(?:24|48|400|800)[- ]?(?:v|volts?))\b/i;

// A resistance reading and suspected excess resistance in a loaded path are different evidence requests.
export const resistanceTest = /\b(?:ohm(?:s|meter)?|continuity (?:reading|check|test)|(?:measur\w*|check\w*|test\w*|record\w*) (?:the )?resistance|resistance (?:test|reading|measurement|mode))\b|Ω/i;
export const requestsLimit = /\b(?:what(?:'s| is)?|which|give me|need|looking for)\b[^.?!]{0,80}\b(?:factory|oem|specified|allowable|permitted|acceptable|maximum)\b[^.?!]{0,60}\b(?:drop|loss|millivolts?|limit|value)\b/i;

const capacityQuestion = /\b(?:carry|handle|supply|deliver|support|pass)\b[^.?!]{0,48}\b(?:current|load|amps?|amperage)\b|\b(?:under|at) (?:its |the )?(?:normal |operating |full )?load\b|\bdraws? (?:its |the )?(?:normal |operating )?current\b/i;
export const returnProbePath = /\b(?:housing|case|ground (?:pin|terminal))\b[^.?!]{0,32}\b(?:negative (?:battery )?post|battery negative)\b/i;
const liveOhms = /\b(?:powered|energized|applying voltage|key[- ]on prime|still live)\b/i;

export function asksAboutCapacity(text: string) {
  return text.split(/(?<=[.!?])\s+/).some(part => {
    const question = part.trim();
    return (question.endsWith("?") || /^(?:can|could|does|will|would)\b/i.test(question))
      && capacityQuestion.test(question) && !/\b(?:valid|reliable|repeat|meter mode)\b/i.test(question);
  });
}

export function circuitMeasurementMethod(text: string) {
  if (otherCircuit.test(text) || !matchCircuitApplication(text)) return;
  if (requestsLimit.test(text)) return "SERVICE_SPECIFICATION";
  if (resistanceTest.test(text)) {
    if (liveOhms.test(text) || !asksAboutCapacity(text)) return "RESISTANCE";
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
