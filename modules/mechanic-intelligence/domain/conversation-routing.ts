import { diagnosticComparison } from "./diagnostic-comparison";
import { referencesEngineeringHistory } from "./engineering-perception";
import { readInquiryMessage } from "./inquiry-context";
import { matchElectricPropulsion } from "./electric-propulsion-guidance";
import { matchExhaustFamily } from "./exhaust-emissions-guidance";
import { matchHvacFamily } from "./hvac-family-guidance";
import { matchWheelTire } from "./wheel-tire-guidance";
import { matchSteeringSuspension } from "./steering-suspension-guidance";
import { matchBrakeFamily } from "./brake-guidance";
import { matchDrivelineMotion } from "./driveline-motion-guidance";
import { getElectricalCircuitGuidance } from "./electrical-circuit-guidance";
import { getStartingChargingGuidance } from "./starting-charging-guidance";
import { getOilLevelGuidance } from "./oil-level-guidance";
import { getCoolingFamilyGuidance } from "./cooling-guidance";
import { getConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes, getDiagnosticCodeReference } from "./diagnostic-code-reference";
import type { DiagnosticInvestigation } from "./diagnostic-investigation";
import { normalizeDiagnosticWording } from "./diagnostic-wording";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "./vehicle-system-knowledge";
import { readReportedVehicleIdentity, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { reportsVehicleCheck } from "./vehicle-check-follow-up";
import { getCabinElectricalGuidance } from "./cabin-electrical-guidance";
import { isDieselColdStartIssue } from "./diesel-cold-start-guidance";

const codeSystems = {
  MISFIRE: "engine-combustion", FUEL_TRIM: "fuel-delivery", FUEL_PRESSURE: "fuel-delivery", EVAP: "exhaust-emissions", OXYGEN: "exhaust-emissions", DIESEL_AFTERTREATMENT: "diesel",
  COOLING: "cooling", CATALYST: "exhaust-emissions", BOOST: "air-and-boost", INTAKE_AIR: "air-and-boost", CAM_CRANK: "engine-combustion", TRANSMISSION_TEMPERATURE: "transmission",
};
const newQuestion = /\b(?:new (?:issue|problem|question)|separate (?:issue|problem|question)|unrelated)\b/i;
// Keep the transition marker for routing, then evaluate only the new inquiry.
export function withoutTopicMarker(message: string) {
  return message.replace(/^(?:(?:new|separate|unrelated) (?:issue|problem|question)|unrelated)\s*[:.\-]\s*/i, "");
}
const returnToIssue = /\b(?:back to|return to|about (?:the|that|my) earlier|revisit)\b/i;
const educationQuestion = /^(?:can you |please )?(?:explain how|how (?:does|do)|what (?:is|are) (?:a |an |the )?|what (?:does|do).{1,55} do\b)/i;
const standaloneReport = /\b(?:my|our|the|this) (?:car|truck|vehicle|engine|door|gearbox|transmission)\b[^.!?]{0,30}\b(?:makes?|has|started|keeps?|sounds? like|won['’]t|doesn['’]t)\b/i;

function subjectOf(message: string) {
  const text = normalizeDiagnosticWording(message);
  if (getCabinElectricalGuidance(text)) return "body-interior";
  if (isDieselColdStartIssue(text)) return "diesel";
  const code = extractDiagnosticCodes(text).map(getDiagnosticCodeReference).find(Boolean);
  if (code) return codeSystems[code.family];
  if (matchBrakeFamily(text)) return "brakes";
  if (matchSteeringSuspension(text)) return "steering-suspension";
  if (matchDrivelineMotion(text)) return "driveline";
  if (matchExhaustFamily(text)) return "exhaust-emissions";
  if (matchElectricPropulsion(text)) return "high-voltage";
  if (matchHvacFamily(text)) return "hvac";
  if (matchWheelTire(text)) return "wheels-tires";
  if (getElectricalCircuitGuidance(text)) return "electrical-electronics";
  if (getStartingChargingGuidance(text)) return "starting-charging";
  if (getOilLevelGuidance(text)) return "lubrication";
  if (getCoolingFamilyGuidance(text)) return "cooling";
  return VEHICLE_SYSTEM_KNOWLEDGE.find(({ symptom }) => symptom.test(text))?.id;
}

export function splitDistinctMechanicInquiries(message: string, identity: DiagnosticVehicleIdentity) {
  const inquiry = readInquiryMessage(message);
  if (inquiry.references.length || inquiry.choices) return [message];
  if (getConsumerGuidance(message, undefined, identity).urgency === "IMMEDIATE") return [message];
  const pieces = message.split(/\s+(?:and|also)\s+|[;\n]+/i).map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length !== 2) return [message];
  const subjects = pieces.map(subjectOf);
  if (!subjects[0] || !subjects[1] || subjects[0] === subjects[1]
    || pieces.every((piece) => extractDiagnosticCodes(piece).length)) return [message];
  return pieces;
}

function sameVehicle(current: DiagnosticVehicleIdentity, prior: DiagnosticVehicleIdentity) {
  return current.vin === prior.vin && current.modelSlug === prior.modelSlug && current.makeSlug === prior.makeSlug && current.year === prior.year;
}

export function resolveConversationVehicle(message: string, selected: DiagnosticVehicleIdentity, previous?: DiagnosticInvestigation) {
  if (selected.modelSlug || selected.vin) return selected;
  const reported = readReportedVehicleIdentity(readInquiryMessage(message).stem) ?? previous?.state.vehicle;
  return reported && (!selected.makeSlug || reported.makeSlug === selected.makeSlug) ? reported : selected;
}

/** Select facts from one investigation. History is chronological and never becomes a combined prompt. */
export function followsDiagnosticComparison(previous: DiagnosticInvestigation, submitted: string) {
  const inquiry = readInquiryMessage(submitted);
  const message = inquiry.stem;
  // An objective-only follow-up may refer to a completed comparison whose
  // observations were supplied in the preceding message. Never revive a
  // previous question, an explicit topic change or a referenced document.
  const prior = previous.observations;
  const reports = previous.state.reports.slice(-prior.length);
  const active = prior.length > 0 && prior.length < 8 && !previous.guidance.showParts &&
    reports.length === prior.length && reports.every((r,i) => !r.submitted && r.text === prior[i] && !r.text.includes("?")) &&
    !inquiry.choices && !inquiry.references.length && message === submitted &&
    !/\b(?:other vehicle|another vehicle|unrelated|new case|separate issue)\b/i.test(message) &&
    !newQuestion.test(message);
  if (!active) return false;
  const history = prior.join(" ");
  const station = /\b(?:upstream|downstream|inlet|outlet|taps?|gauges?|ports?|stations?|transducers?|pickups?|probes?)\b/i;
  const reading = /\b(?:pressure|kpa|pa|bar|mbar|psi|mpa|pascal\w*|kilopascal\w*|airflow|manometer)\b/i;
  // A station setup, its observations and its objective can arrive as
  // separate messages. Carry only evidence in one uninterrupted experiment.
  if (station.test(history) && (reading.test(history) || reading.test(message)) &&
      !extractDiagnosticCodes(message).length && !extractDiagnosticCodes(history).length &&
      !/\b(?:another|other vehicle|different (?:car|vehicle|assembly|setup)|unrelated|new (?:run|setup|case|topic)|previous job)\b/i.test(history+" "+message)) {
    if (!message.includes("?") && (station.test(message) || reading.test(message)) &&
        /\b(?:pressure|flow|airflow|tap|taps|gauge|station|upstream|downstream)\b/i.test(history)) return true;
    if (/\b(?:pressure|difference|drop|loss|reading\w*|gradient|delta|span|taps?)\b/i.test(message) &&
        diagnosticComparison([...prior,message])?.diagnosticComparison === "SPATIAL_PRESSURE") return true;
  }
  return message.trim().split(/(?<=[.!?])\s+/).every(part =>
      /^[^.!?]+\?$/.test(part) || /^(?:please )?(?:what|where|which|how|does|can|explain|identify|determine|assess|compare|distinguish|locali[sz]e)\b/i.test(part)) &&
    /\b(?:it|this|that|those|these|result|outcome|observations?|evidence|comparison|change|symptom|retest|which (?:site|location|side|path|change|intervention|component|channel|station|interface)|where (?:was|did) (?:the )?(?:trace|leak|fluid|oil|smoke))\b/i.test(message) &&
    Boolean(diagnosticComparison([...prior, message]));
}

export function selectConversationInvestigation<T extends DiagnosticInvestigation>(
  message: string, identity: DiagnosticVehicleIdentity, history: readonly T[],
): T | undefined {
  const active = history.at(-1);
  const submitted = message;
  if (!active || !sameVehicle(identity, active.state.vehicle)) return undefined;
  message = readInquiryMessage(message).stem;
  const codes = extractDiagnosticCodes(message);
  if (!newQuestion.test(message) && codes.length) {
    const matching = history.findLast((turn) => sameVehicle(identity, turn.state.vehicle)
      && codes.every((code) => turn.state.reports.some(({ obd }) => obd.some(({ base }) => base === code))));
    if (matching) return matching;
  }
  const latestSubject = subjectOf(message);
  if (latestSubject && returnToIssue.test(message)) {
    const matching = history.findLast((turn) => sameVehicle(identity, turn.state.vehicle)
      && subjectOf(turn.observations[0]) === latestSubject);
    if (matching) return matching;
  }
  if (newQuestion.test(message)) return undefined;
  if (referencesEngineeringHistory(message, active.state.reports.map(report => report.text))) return active;
  const check = active.guidance.pendingCheck;
  if (check && reportsVehicleCheck(check, message)) return active;
  const currentSubject = subjectOf(active.observations[0]);
  if (latestSubject && currentSubject && latestSubject !== currentSubject && !codes.length) return undefined;
  if (!codes.length && followsDiagnosticComparison(active, submitted)) return active;
  if (latestSubject && latestSubject !== currentSubject && !codes.length) return undefined;
  const isolated = getConsumerGuidance(message, undefined, identity);
  if (active.guidance.urgency !== "IMMEDIATE" && (isolated.showParts || (!codes.length && educationQuestion.test(message.trim())))) return undefined;
  if (!codes.length && !latestSubject && active.guidance.topic === "DIAGNOSTIC_CODE" && standaloneReport.test(message)) return undefined;
  return active;
}
