import { getCoolingFamilyGuidance } from "./cooling-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "./vehicle-system-knowledge";
import { getSystemDiagnosticKnowledge } from "./vehicle-system-relationships";
import { getVehicleCheckProgress } from "./vehicle-check-follow-up";
import { findVehicleDiagnosticReferences, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { weakVentAirflow } from "./hvac-airflow-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { getCabinElectricalGuidance } from "./cabin-electrical-guidance";
import { repairOperations } from "./repair-operations";
import { getRailPressureCheckProgress } from "./rail-pressure-guidance";

const externalOilLeak = /\b(?:oil (?:leak\w*|drip\w*)|leak(?:ing|s)? (?:engine )?oil)\b/i;

const educationRequest = /\b(?:what (?:is|are)|how (?:do|does)|what (?:does|do) .{1,60}\bdo|explain|tell me about|difference between|purpose of)\b/i;
const parkingBrakeAutoRelease = /\b(?:parking brake|handbrake|epb)\b[^.!?]{0,40}\b(?:release automatically|automatically release|auto[- ]release)\b/i;
const headlampFailure = /\b(?:low beams?|high beams?|headlamps?|led headlights?)\b[^.!?]{0,38}\b(?:is out|are out|went out|failed|stopped working|not working|flicker\w*|don['’]t work|won['’]t work)\b|\bheadlights? system error\b/i;
const lampSideReported = /\b(?:one|both|left|right|driver(?:'s)? side|passenger side)\b[^.!?]{0,18}\b(?:low beam|high beam|headlight|headlamp)s?\b|\b(?:works|fails) on one side\b/i;

export function getVehicleSystemGuidance(message: string, followUp?: string, vehicle?: DiagnosticVehicleIdentity): ConsumerGuidance | undefined {
  if (parkingBrakeAutoRelease.test(message)) {
    const { title: label, href } = mechanic100Sources.hondaParkingBrakeConditions;
    return {
      urgency: "UNDETERMINED",
      title: "Check the conditions for automatic parking brake release",
      detail: "Automatic release has vehicle-specific prerequisites. The exact warning and whether normal switch release works help distinguish an unmet condition from a fault.",
      nextChecks: ["Use the owner’s manual for the exact model. If the brake remains applied, keep the vehicle parked and arrange assistance."],
      question: followUp || /\b(?:release[sd]?|works?) with (?:the )?switch\b/i.test(message)
        ? undefined : "Does it release with the switch under the conditions in the owner’s manual?",
      sources: [{ label, href }],
    };
  }
  if (headlampFailure.test(message)) {
    const { gmHalogenLamp, nissanLedLamp } = mechanic100Sources;
    return {
      urgency: "UNDETERMINED",
      title: "Identify the failed lamp function and circuit",
      detail: "One failed lamp can have a local cause. A shared feed or control problem can affect several functions. The right check depends on whether the vehicle uses a replaceable bulb or an LED assembly.",
      nextChecks: ["While parked, note which beam and which side are affected. Ask the shop to check the connector, power and ground under load, and any required control signal before choosing a lamp or module."],
      question: followUp || lampSideReported.test(message) ? undefined : "Is one side affected or are both sides affected?",
      sources: [gmHalogenLamp, nissanLedLamp].map(({ title: label, href }) => ({ label, href })),
    };
  }
  const cabinElectrical = getCabinElectricalGuidance(message);
  if (cabinElectrical) return cabinElectrical;
  if (externalOilLeak.test(message)) {
    const { title: label, href } = mechanic100Sources.gmOilLeakIsolation;
    return {
      urgency: "UNDETERMINED",
      title: "Trace the oil leak back to the first wet point",
      detail: "Oil can run down the engine or along a shield before it drips. If the fluid is engine oil, common areas to inspect include the valve-cover sealing edge, the filter or its housing, and the drain-plug area. The drip location alone leaves the source open.",
      nextChecks: ["With the vehicle parked on level ground and the engine off, check the oil level using the owner’s manual and note how quickly the spot grows. Keep clear of hot parts and stay out from under the car. If the oil-pressure warning comes on, pull over safely and switch the engine off."],
      repairPaths: [repairOperations["repair-engine-oil-seal"].guidance],
      question: "Did it start after an oil change, and is the engine oil level dropping?",
      sources: [{ label, href }],
    };
  }
  const railPressure = getRailPressureCheckProgress(message);
  if (railPressure) return { urgency: "UNDETERMINED", title: "Compare rail pressure in the same event", ...railPressure };
  const weakAirflowReported = weakVentAirflow.test(message);
  const coolingFamily = getCoolingFamilyGuidance(message);
  const symptom = VEHICLE_SYSTEM_KNOWLEDGE.find((system) => coolingFamily
    ? system.id === "cooling" : system.symptom.test(message) || (system.id === "hvac" && weakAirflowReported));
  if (symptom) {
    const vehicleReferences = findVehicleDiagnosticReferences(message, [], vehicle, symptom.id);
    const nextCheck = symptom.refinements?.find(({ match }) => match.test(message))?.nextCheck
      ?? getSystemDiagnosticKnowledge(symptom.id)?.inspection.steps[0] ?? symptom.nextCheck;
    const progress = getVehicleCheckProgress(symptom.id, message);
    if (coolingFamily && !progress?.nextChecks && !progress?.question) {
      return { ...coolingFamily, pendingCheck: "COOLING_OBSERVATION", vehicleReferences };
    }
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
