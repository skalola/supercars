import type { ConsumerGuidance } from "./consumer-guidance";
import { coolingEvidence } from "./cooling-evidence";
import { createFamilyGuidance } from "./family-symptom-guidance";
import { measurementRevision } from "./measurement-report";

export const getCoolingFamilyGuidance = createFamilyGuidance(coolingEvidence);

export function reportsActiveTemperatureWarning(message: string) {
  return /\b(?:my (?:car|truck|vehicle) is overheating (?:now|right now)|(?:my |the )?(?:red coolant temperature warning|red overheat warning) (?:is on|just came on)|(?:my |the )?temperature gauge (?:is|just reached) (?:at )?h)\b/i.test(message);
}

export function getCoolingConfigurationQuestion(message: string): ConsumerGuidance | undefined {
  const electricCooling = /\b(?:battery[- ]electric|fully electric|all[- ]electric|bev|my ev|inverter coolant|traction battery coolant)\b/i;
  const equipmentReport = (measurementRevision(message)?.text ?? message)
    .replace(/\b(?:not|never) (?:a |an )?(?:battery[- ]electric|fully electric|all[- ]electric|bev|my ev)\b/gi, "");
  if (electricCooling.test(equipmentReport) && /\b(?:coolant|radiator|cooling fan|p0128|p0116|p0480|overheats?)\b/i.test(message)) return {
    urgency: "UNDETERMINED", title: "Identify the affected cooling circuit",
    detail: "A vehicle can have separate thermal circuits for the battery, drive electronics and engine when fitted. The affected circuit determines which temperature and fan checks apply.",
    question: "Which vehicle, warning or scan module identified the affected circuit?",
    nextChecks: ["Share the original warning or scan report. Leave high-voltage components and coolant circuits closed for qualified service."],
    sources: [],
  };
}
