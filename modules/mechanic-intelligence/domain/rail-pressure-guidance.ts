import { fuelAndDieselReferences, railPressureCheck } from "./fuel-and-diesel-evidence";
import { measurementRevision } from "./measurement-report";

export const reportedRailPressureProblem = /\b(?:fuel )?rail pressure\b[^.!?]{0,44}\b(?:disagrees?|differs?|mismatch|out of range|(?:above|below) (?:the )?(?:target|request\w*)|(?:does not|doesn['’]t) match)\b/i;
const matchedCapture = /\b(?:same|single) (?:scan |data )?(?:capture|frame|snapshot|event|crank(?:ing)? (?:event|attempt)|recording)\b/i;
const unmatchedCapture = /\b(?:different (?:times?|days?|events?|attempts?|captures?|frames?|conditions?|units)|not (?:(?:from|in) )?(?:the )?same)\b/i;
const matchingUnits = /\b(?:same units|both (?:readings )?(?:are |were )?in (?:psi|bar|kpa|mpa))\b/i;

export function reportsRailPressureComparison(message: string) {
  return matchedCapture.test(message) || unmatchedCapture.test(message) || matchingUnits.test(message);
}

export function getRailPressureCheckProgress(message: string) {
  if (!reportedRailPressureProblem.test(message.replace(/\b(?:no|without) (?:a )?mismatch\b/gi, ""))) return undefined;
  const setup = (measurementRevision(message)?.text ?? message).match(/[^.!?;\n]+[.!?]?/g) ?? [];
  const reportedSetup = setup.filter((clause) => !clause.endsWith("?") && !/\b(?:if|whether|maybe|might|think|not sure)\b/i.test(clause)).join(". ");
  const comparable = matchedCapture.test(reportedSetup) && matchingUnits.test(reportedSetup) && !unmatchedCapture.test(reportedSetup);
  return {
    detail: comparable
      ? "The saved readings reportedly cover the same event and use the same units. A shop can use the comparison to investigate pressure control and verify the sensing circuit."
      : "The requested value is the controller’s target. The reported value comes from the sensing circuit. A useful comparison needs both readings from the same operating event.",
    question: comparable ? undefined : "Were requested and reported rail pressure saved in the same capture and shown in the same units?",
    nextChecks: [railPressureCheck.action, railPressureCheck.safety],
    sources: fuelAndDieselReferences(railPressureCheck.sources),
    pendingCheck: "RAIL_PRESSURE_CAPTURE" as const,
  };
}
