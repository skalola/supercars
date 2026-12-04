import { airAndBoostEvidence } from "./air-and-boost-evidence";
import { measurementRevision } from "./measurement-report";
import { createFamilyGuidance } from "./family-symptom-guidance";

export const getAirAndBoostGuidance = createFamilyGuidance(airAndBoostEvidence);

export function getAirConfigurationQuestion(message: string) {
  const boostReport = /\b(?:p0299|p0234|underboost|overboost|boost (?:above|below|pressure|is)|(?:low|high) boost)\b/i;
  const naturallyAspirated = /\b(?:naturally aspirated|no (?:turbo or supercharger|forced induction))\b/i;
  const electric = /\b(?:fully electric|all[- ]electric|battery[- ]electric|bev|my ev)\b/i;
  const cableThrottle = /\b(?:throttle cable|cable[- ](?:operated|driven) throttle)\b/i;
  const equipmentReport = (measurementRevision(message)?.text ?? message)
    .replace(/\b(?:not|never) (?:a |an )?(?:naturally aspirated|fully electric|all[- ]electric|battery[- ]electric|bev|cable[- ](?:operated|driven) throttle)\b/gi, "");
  if ((naturallyAspirated.test(equipmentReport) && boostReport.test(message))
    || (electric.test(equipmentReport) && (boostReport.test(message) || /\b(?:p0068|p0101|throttle (?:lag|response)|maf and map)\b/i.test(message)))
    || (cableThrottle.test(equipmentReport) && /\b(?:delayed throttle|throttle (?:lag|response delay))\b/i.test(message))) return {
    urgency: "UNDETERMINED" as const, title: "Confirm the fitted powertrain and the source of the report",
    detail: "The reported setup does not match the equipment used for this check. Confirm the fitted engine and controls, and which vehicle and module supplied any scan data.",
    nextChecks: ["Check the powertrain description and the original scan report before choosing any component test."],
    question: "What powertrain is fitted, and where did the reading or symptom come from?",
    sources: [],
  };
}
