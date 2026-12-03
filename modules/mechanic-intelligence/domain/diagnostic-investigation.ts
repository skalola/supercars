import { getConsumerGuidance, type ConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes } from "./diagnostic-code-reference";
import { startsNewHeavyDutyScan } from "./heavy-duty-scan-fields";
import { isModuleScopedCode, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { reportsVehicleCheck } from "./vehicle-check-follow-up";
import { buildInvestigationState, INVESTIGATION_REPORT_LIMIT, recordInvestigationReport, scopeInvestigationReports, type InvestigationState } from "./investigation-state";

export type DiagnosticInvestigation = { observations: string[]; guidance: ConsumerGuidance; state: InvestigationState };

export function advanceDiagnosticInvestigation(message: string, identity: DiagnosticVehicleIdentity, previous?: DiagnosticInvestigation) {
  const oldVehicle = previous?.state.vehicle;
  if (oldVehicle && (oldVehicle.vin || oldVehicle.modelSlug) && (oldVehicle.vin !== identity.vin || oldVehicle.modelSlug !== identity.modelSlug
    || oldVehicle.makeSlug !== identity.makeSlug || oldVehicle.year !== identity.year)) previous = undefined;
  const reportedCheck = previous?.guidance.pendingCheck && reportsVehicleCheck(previous.guidance.pendingCheck, message);
  const currentCodes = extractDiagnosticCodes(message);
  const previousCodes = previous?.guidance.question ? extractDiagnosticCodes(previous.observations.join(". ")) : [];
  const repeatsScopedCode = currentCodes.some(isModuleScopedCode) && currentCodes.every((code) => previousCodes.includes(code));
  const newObdQuestion = previous?.guidance.topic === "DIAGNOSTIC_CODE" && !reportedCheck && !repeatsScopedCode && currentCodes.length > 0;
  const newHeavyDutyQuestion = previous?.guidance.question && startsNewHeavyDutyScan(message, previous.observations.join(". "));
  const newCodeQuestion = (newObdQuestion || newHeavyDutyQuestion)
    && !/\b(?:also|alongside|along with|as well|too)\b/i.test(message);
  const continuing = previous && !newCodeQuestion && (previous.guidance.question || previous.guidance.topic === "DIAGNOSTIC_CODE"
    || previous.guidance.urgency === "IMMEDIATE" || reportedCheck) ? previous : undefined;
  const before = continuing?.state.reports ?? [];
  const latest = recordInvestigationReport(message, (before.at(-1)?.ordinal ?? 0) + 1, reportedCheck ? previous?.guidance.pendingCheck : undefined);
  const reports = before.length ? [before[0], ...before.slice(1).slice(-(INVESTIGATION_REPORT_LIMIT - 2)), latest] : [latest];
  const observations = scopeInvestigationReports(reports, continuing?.guidance.pendingCheck).map(({ text }) => text);
  const followUp = observations.slice(1).join(". ") || undefined;
  const next = getConsumerGuidance(observations[0], followUp, identity);
  const guidance = previous?.guidance.urgency === "IMMEDIATE" && next.urgency !== "IMMEDIATE" ? previous.guidance : next;
  return { observations, guidance, followUp, state: buildInvestigationState(reports, identity, guidance) };
}

export function replayDiagnosticInvestigation(observations: readonly string[], identity: DiagnosticVehicleIdentity) {
  let investigation: ReturnType<typeof advanceDiagnosticInvestigation> | undefined;
  for (const observation of observations) investigation = advanceDiagnosticInvestigation(observation, identity, investigation);
  return investigation;
}
