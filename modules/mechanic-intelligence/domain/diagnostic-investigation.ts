import { getConsumerGuidance, type ConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes } from "./diagnostic-code-reference";
import { startsNewHeavyDutyScan } from "./heavy-duty-scan-fields";
import { isModuleScopedCode, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { reportsVehicleCheck } from "./vehicle-check-follow-up";

export type DiagnosticInvestigation = { observations: string[]; guidance: ConsumerGuidance };

export function advanceDiagnosticInvestigation(message: string, identity: DiagnosticVehicleIdentity, previous?: DiagnosticInvestigation) {
  const reportedCheck = previous?.guidance.pendingCheck && reportsVehicleCheck(previous.guidance.pendingCheck, message);
  const currentCodes = extractDiagnosticCodes(message);
  const previousCodes = previous?.guidance.question ? extractDiagnosticCodes(previous.observations.join(". ")) : [];
  const repeatsScopedCode = currentCodes.some(isModuleScopedCode) && currentCodes.every((code) => previousCodes.includes(code));
  const newObdQuestion = previous?.guidance.topic === "DIAGNOSTIC_CODE" && !reportedCheck && !repeatsScopedCode && currentCodes.length > 0;
  const newHeavyDutyQuestion = previous?.guidance.question && startsNewHeavyDutyScan(message, previous.observations.join(". "));
  const newCodeQuestion = (newObdQuestion || newHeavyDutyQuestion)
    && !/\b(?:also|alongside|along with|as well|too)\b/i.test(message);
  const continuing = previous && !newCodeQuestion && (previous.guidance.question || previous.guidance.topic === "DIAGNOSTIC_CODE"
    || previous.guidance.urgency === "IMMEDIATE" || reportedCheck);
  const observations = continuing ? [previous.observations[0], ...previous.observations.slice(1).slice(-3), message] : [message];
  const followUp = observations.slice(1).join(". ") || undefined;
  const next = getConsumerGuidance(observations[0], followUp, identity);
  const guidance = previous?.guidance.urgency === "IMMEDIATE" && next.urgency !== "IMMEDIATE" ? previous.guidance : next;
  return { observations, guidance, followUp };
}
