import type { ConsumerGuidance } from "./consumer-guidance";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "./vehicle-system-knowledge";
import { getSystemDiagnosticKnowledge } from "./vehicle-system-relationships";
import { getVehicleCheckProgress } from "./vehicle-check-follow-up";
import { findVehicleDiagnosticReferences, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { weakVentAirflow } from "./hvac-airflow-guidance";

const educationRequest = /\b(?:what (?:is|are)|how (?:do|does)|what (?:does|do) .{1,60}\bdo|explain|tell me about|difference between|purpose of)\b/i;

export function getVehicleSystemGuidance(message: string, followUp?: string, vehicle?: DiagnosticVehicleIdentity): ConsumerGuidance | undefined {
  const weakAirflowReported = weakVentAirflow.test(message);
  const symptom = VEHICLE_SYSTEM_KNOWLEDGE.find((system) => system.symptom.test(message) || (system.id === "hvac" && weakAirflowReported));
  if (symptom) {
    const vehicleReferences = findVehicleDiagnosticReferences(message, [], vehicle, symptom.id);
    const nextCheck = symptom.refinements?.find(({ match }) => match.test(message))?.nextCheck
      ?? getSystemDiagnosticKnowledge(symptom.id)?.inspection.steps[0] ?? symptom.nextCheck;
    const progress = getVehicleCheckProgress(symptom.id, message);
    return {
      urgency: "UNDETERMINED",
      title: symptom.title,
      detail: progress?.detail ?? symptom.discriminator,
      nextChecks: progress?.nextChecks ?? [...vehicleReferences.flatMap((reference) => reference.nextCheck ? [reference.nextCheck] : []), nextCheck],
      question: progress?.question ?? (followUp || symptom.answeredBy?.test(message) || (symptom.id === "hvac" && weakAirflowReported)
        ? undefined : symptom.question),
      pendingCheck: progress?.pendingCheck,
      sources: [symptom.source, ...(progress?.sources ?? [])],
      vehicleReferences,
    };
  }

  if (!educationRequest.test(message)) return undefined;
  const systems = VEHICLE_SYSTEM_KNOWLEDGE.filter((system) => system.concepts.test(message)).slice(0, 2);
  if (!systems.length) return undefined;
  return {
    urgency: "UNDETERMINED",
    title: systems.map(({ label }) => label).join(" and "),
    detail: systems.map(({ principle }) => principle).join(" "),
    sources: [...new Map(systems.map(({ source }) => [source.href, source])).values()],
  };
}
