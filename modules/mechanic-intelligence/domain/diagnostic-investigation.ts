import { followsDiagnosticComparison } from "./conversation-routing";
import { reviewDiagnosticEvidence, type DiagnosticEvidenceReviewInput } from "./diagnostic-evidence-review";
import { referencesEngineeringHistory } from "./engineering-perception";
import { continuedWorkshopComparison } from "./workshop-comparison-pair";
import { roadNoiseComparison } from "./road-noise-comparison";
import { reportsBrakeLoss } from "./brake-safety";
import { readInquiryMessage } from "./inquiry-context";
import { clarifyOwnerObservation } from "./owner-observation";
import { isCylinderOrderReport } from "./cylinder-sealing-guidance";
import { revisesCircuitReading } from "./engineering-calculation";
import { getConsumerGuidance, type ConsumerGuidance } from "./consumer-guidance";
import type { DiagnosticCatalogEntries } from "./diagnostic-catalog";
import { extractDiagnosticCodes, getDiagnosticCodeReference } from "./diagnostic-code-reference";
import { startsNewHeavyDutyScan } from "./heavy-duty-scan-fields";
import { omitPairedCoolantCodeFromLookup } from "./j1939-references";
import { resolveConversationVehicle, selectConversationInvestigation, splitDistinctMechanicInquiries, withoutTopicMarker } from "./conversation-routing";
import { isModuleScopedCode, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { reportsVehicleCheck } from "./vehicle-check-follow-up";
import { previousEvidenceForFollowUp } from "./measurement-observations";
import { measurementRevision } from "./measurement-report";
import { appendInvestigationReport, buildInvestigationState, recordInvestigationReport, scopeInvestigationReports, type InvestigationState } from "./investigation-state";

export type DiagnosticInvestigation = { observations: string[]; guidance: ConsumerGuidance; state: InvestigationState };

const unknownReply = /^(?:(?:i(?:['’]m| am) )?(?:not sure|unsure)|(?:i )?(?:don['’]t|do not) know|(?:i )?(?:didn['’]t|did not) (?:notice|see|hear)|(?:i )?(?:can['’]t|cannot) (?:tell|check)(?: right now)?)[.!?\s]*$/i;
const missingTool = /^(?:i |we )?(?:don['’]t have|do not have|haven['’]t got|have no) (?:a |an |the )?(?:scan tool|(?:code |obd2? )?(?:scanner|reader)|(multimeter|volt ?meter|(?:infrared )?thermometer|(?:voltage|pressure) gauge))(?: handy| right now)?[.!?\s]*$/i;
const scanCollection = /^save (?:the full scan|all (?:the )?scan codes)\b/i;
const observationFollowUp = /^(?:it (?:still|only|also|no longer|now|happens|starts|stops|gets|goes|changes|stays|cranks|turns over|smooths out)\b|(?:i|we|the shop|the technician) (?:checked|tested|measured|compared|retested)\b)/i;

function deferClarification(message: string, guidance: ConsumerGuidance, prompt: ConsumerGuidance["ownerPrompt"]): ConsumerGuidance {
  const tool = missingTool.exec(message.trim());
  const unavailableLights = prompt === "DASH_LIGHTS" && /^(?:i )?(?:didn['’]t|did not|couldn['’]t|could not) (?:see|notice|tell) (?:what (?:the )?(?:dash(?:board)? )?lights did|whether (?:they|the lights) (?:dimmed|stayed on))[.!]?$/i.test(message.trim());
  if (guidance.urgency === "IMMEDIATE" || guidance.showParts || (!tool && !unavailableLights && !unknownReply.test(message.trim()))) return guidance;
  const fallback = tool
    ? tool[1]
      ? "Share when the symptom happens and any readings you already have. A shop can take the missing measurement."
      : "Save the exact dashboard message and note when it appears. If you already have a scan or service report, bring it to the shop."
    : "Use what you already observed. Note when the symptom happens and any warning you saw, and share that history with a shop.";
  const checks = tool && !tool[1] ? guidance.nextChecks?.filter((check) => !scanCollection.test(check)) : guidance.nextChecks;
  return {
    ...guidance,
    ...(tool || !checks?.length ? { nextTest: undefined, nextChecks: [fallback, ...(checks ?? [])] } : { nextChecks: checks }),
    question: undefined,
  };
}

export function advanceDiagnosticInvestigation(message: string, identity: DiagnosticVehicleIdentity, previous?: DiagnosticInvestigation, catalog?: DiagnosticCatalogEntries) {
  const submitted = withoutTopicMarker(message);
  const explicitBoundary = submitted !== message;
  const inquiry = readInquiryMessage(submitted);
  message = inquiry.stem;
  const oldVehicle = previous?.state.vehicle;
  if (oldVehicle && (oldVehicle.vin || oldVehicle.modelSlug) && (oldVehicle.vin !== identity.vin || oldVehicle.modelSlug !== identity.modelSlug
    || oldVehicle.makeSlug !== identity.makeSlug || oldVehicle.year !== identity.year)) previous = undefined;
  const reportedCheck = previous?.guidance.pendingCheck && reportsVehicleCheck(previous.guidance.pendingCheck, message);
  const currentCodes = extractDiagnosticCodes(message);
  const previousCodes = previous ? extractDiagnosticCodes(previous.observations.join(". ")) : [];
  const repeatsCode = currentCodes.length > 0 && currentCodes.every((code) => previousCodes.includes(code));
  const newObdQuestion = previous?.guidance.topic === "DIAGNOSTIC_CODE" && !reportedCheck && !repeatsCode && currentCodes.length > 0;
  const newHeavyDutyQuestion = previous?.guidance.question && startsNewHeavyDutyScan(message, previous.observations.join(". "));
  const newCodeQuestion = (newObdQuestion || newHeavyDutyQuestion)
    && !/\b(?:also|alongside|along with|as well|too)\b/i.test(message);
  const comparisonContinuation = previous && !explicitBoundary && followsDiagnosticComparison(previous, submitted);
  const relatedObservation = previous && !previous.guidance.showParts
    && (comparisonContinuation || referencesEngineeringHistory(message, previous.state.reports.map(report => report.text)) || continuedWorkshopComparison(previous.observations.at(-1), message) || reportsBrakeLoss(message, previous.observations.join(". ")) || observationFollowUp.test(message.trim()) || (previous.guidance.topic === "MEASUREMENT" && (revisesCircuitReading(message) || isCylinderOrderReport(message))) || Boolean(measurementRevision(message))
      || (previous.guidance.topic === "MEASUREMENT" && roadNoiseComparison([...previous.observations, message]))
      || Boolean(previousEvidenceForFollowUp(previous.observations.at(-1), message)));
  const continuing = previous && !newCodeQuestion && (previous.guidance.question || previous.guidance.topic === "DIAGNOSTIC_CODE"
    || previous.guidance.urgency === "IMMEDIATE" || reportedCheck || relatedObservation) ? previous : undefined;
  const before = continuing?.state.reports ?? [];
  const clarified = continuing?.guidance.question ? clarifyOwnerObservation(continuing.guidance.ownerPrompt, message) : undefined;
  const latest = recordInvestigationReport(message, (before.at(-1)?.ordinal ?? 0) + 1, reportedCheck ? previous?.guidance.pendingCheck : undefined, clarified, inquiry.references.length ? submitted : undefined);
  const reports = appendInvestigationReport(before, latest, continuing?.guidance.pendingCheck);
  const scoped = comparisonContinuation && continuing ? reports.slice(-1 - continuing.observations.length) : continuing && referencesEngineeringHistory(message, before.map(report => report.text))
    ? reports : scopeInvestigationReports(reports, continuing?.guidance.pendingCheck);
  const observations = scoped.map(({ text }) => text);
  const followUp = observations.slice(1).join(". ") || undefined;
  const contextualFollowUp = scoped.slice(1).map(report => report.clarified ?? report.text).join(". ") || undefined;
  const evaluated = observations.length === 1
    ? getConsumerGuidance(submitted, undefined, identity, catalog)
    : getConsumerGuidance(scoped[0].submitted ?? observations[0], contextualFollowUp, identity, catalog,
      scoped.map(report => report.submitted ?? report.text));
  const next = continuing?.guidance.question ? deferClarification(message, evaluated, continuing.guidance.ownerPrompt) : evaluated;
  const guidance = previous?.guidance.urgency === "IMMEDIATE" && next.urgency !== "IMMEDIATE" ? previous.guidance : next;
  return { observations, guidance, followUp, state: buildInvestigationState(reports, identity, guidance) };
}

export function replayDiagnosticInvestigation(observations: readonly string[], identity: DiagnosticVehicleIdentity) {
  let investigation: DiagnosticInvestigation | undefined;
  for (const observation of observations) investigation = advanceDiagnosticInvestigation(observation, identity, investigation);
  return investigation;
}

export function replayMechanicConversation(observations: readonly string[], identity: DiagnosticVehicleIdentity) {
  const history: DiagnosticInvestigation[] = [];
  for (const observation of observations) {
    for (const inquiry of splitDistinctMechanicInquiries(observation, identity)) {
      const scopedVehicle = resolveConversationVehicle(inquiry, identity, history.at(-1));
      const prior = selectConversationInvestigation(inquiry, scopedVehicle, history);
      history.push(advanceDiagnosticInvestigation(inquiry, scopedVehicle, prior));
    }
  }
  return history.at(-1);
}

export function getInvestigationCatalogCodes(report: string, urgency: ConsumerGuidance["urgency"]) {
  if (urgency === "IMMEDIATE") return [];
  return extractDiagnosticCodes(report).filter((code) => !getDiagnosticCodeReference(code) && !isModuleScopedCode(code)
    && !(code === "P2560" && omitPairedCoolantCodeFromLookup(report)));
}

/** Re-evaluate the current investigation against server-reviewed records only.
 * A reported observation can raise a conflict but cannot eliminate a candidate.
 */
export function reviewInvestigationTests(
  investigation: DiagnosticInvestigation,
  records: Omit<DiagnosticEvidenceReviewInput, "state"> & {
    vehicle: DiagnosticVehicleIdentity;
    configurationRevision: number;
  },
  currentRevision: number,
) {
  const { state } = investigation;
  const vehicle = state.vehicle;
  if (!Number.isSafeInteger(currentRevision) || currentRevision < 1 ||
      records.configurationRevision !== currentRevision || !vehicle.vin?.trim() ||
      (["vin", "makeSlug", "modelSlug", "year"] as const).some(key => records.vehicle[key] !== vehicle[key])) {
    return { status: "CONFIGURATION_UNCONFIRMED" as const };
  }
  return reviewDiagnosticEvidence({ ...records, state });
}
