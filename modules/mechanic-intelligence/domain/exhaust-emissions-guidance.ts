import type { ConsumerGuidance } from "./consumer-guidance";
import { exhaustEmissionsEvidence } from "./exhaust-emissions-evidence";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { measurementRevision } from "./measurement-report";

export type ExhaustFamilyId = keyof typeof exhaustEmissionsEvidence;
const matchFamily = createFamilyMatcher(exhaustEmissionsEvidence);
const batteryOnly = /\b(?:battery[- ]electric|fully electric|all[- ]electric|bev|my ev)\b/i;
const diesel = /\b(?:diesel|tdi|duramax|power\s*stroke)\b/i;

export function matchExhaustFamily(message: string) {
  return matchFamily(message.replace(batteryOnly, "").replace(diesel, ""));
}

export function incompatibleExhaustEquipment(id: ExhaustFamilyId, message: string) {
  return batteryOnly.test(message) || (id.startsWith("evap-") && diesel.test(message));
}

function reportMatches(report: string, pattern: RegExp) {
  return report.split(/[.!?;,]|\bbut\b/i).some(clause => {
    const hit = pattern.exec(clause);
    return hit && !/\b(?:no|not|never|without|if|didn't|doesn't|wasn't)\b/i.test(clause.slice(0, hit.index));
  });
}

export function getExhaustGuidance(message: string, followUp?: string, codeFamily?: ExhaustFamilyId): ConsumerGuidance | undefined {
  const id = codeFamily ?? (matchExhaustFamily(message)?.id as ExhaustFamilyId | undefined);
  if (!id) return undefined;
  const family = exhaustEmissionsEvidence[id];
  if (incompatibleExhaustEquipment(id, message)) {
    return { urgency: "UNDETERMINED", title: "Confirm the vehicle and reporting module",
      detail: "This monitor requires compatible combustion-engine equipment. Check which vehicle and module produced the scan before applying its procedure.",
      question: "What powertrain and module are shown on the scan report?", sources: [] };
  }
  const current = measurementRevision(message)?.text ?? followUp ?? message;
  if (id === "evap-leak-code" && reportMatches(current, /\bsmoke (?:escaped |came out |was seen )?(?:from|at|around) (?:the )?filler(?: neck| seal)?\b/i))
    return describeFamilyGuidance(family, exhaustEmissionsEvidence[id].checks[1]);
  if (id === "evap-purge-flow-disagreement" && reportMatches(current, /\bflow (?:was |is )?(?:seen |measured )?(?:with|when|while) (?:the )?(?:purge|valve) (?:was |is )?(?:commanded )?closed\b/i))
    return describeFamilyGuidance(family, exhaustEmissionsEvidence[id].checks[1]);
  if (id === "oxygen-sensor-signal-disagreement" && reportMatches(current, /\b(?:exhaust )?leak (?:upstream of|before|ahead of) (?:the |that )?(?:oxygen |o2 |lambda )?sensor\b/i))
    return describeFamilyGuidance(family, exhaustEmissionsEvidence[id].checks[1]);
  if (id === "exhaust-leak-or-rattle" && reportMatches(current, /\b(?:only |mainly )?(?:over|on) bumps\b/i))
    return describeFamilyGuidance(family, exhaustEmissionsEvidence[id].checks[1]);
  if (id === "exhaust-leak-or-rattle" && !followUp) return {
    ...describeFamilyGuidance(family), question: "On your last trip, did the sound follow engine speed or happen mainly over bumps?",
  };
  return describeFamilyGuidance(family);
}
