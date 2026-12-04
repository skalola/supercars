import type { ConsumerGuidance } from "./consumer-guidance";
import { createFamilyGuidance, describeDiagnosticCheck } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";
import { oilLevelEvidence } from "./oil-level-evidence";
import { repairOperations } from "./repair-operations";

const matchFamily = createFamilyGuidance(oilLevelEvidence);
const externalOilLeak = /\b(?:oil (?:leak\w*|drip\w*)|leak(?:ing|s)? (?:engine )?oil)\b/i;
const serviceTiming = /\b(?:after|since|following) (?:an? |the |my |its |last |yesterday's |recent )?(?:oil (?:and filter )?(?:change|service)|oil was changed|service)\b/i;
const otherCircuit = /\b(?:transmission|gearbox|differential|gear|fork|compressor) oil\b|\b(?:fully electric|all[- ]electric|battery[- ]electric|bev|my ev)\b/i;

export function getOilLevelGuidance(message: string, followUp?: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  const fluidContext = current.replace(/\b(?:not|never) (?:an? )?(?:fully electric|all[- ]electric|battery[- ]electric|bev|ev|(?:transmission|gearbox|differential|gear) oil)\b/gi, "");
  if (otherCircuit.test(fluidContext) && /\b(?:oil|dipstick)\b/i.test(current)) return {
    urgency: "UNDETERMINED", title: "Identify the fluid and the affected unit",
    detail: "Drive units, transmissions and engines use different fluid-level checks. Use the manual for the affected unit before adding fluid.",
    question: "Which unit or display did the fluid reading come from?",
    sources: [],
  };
  const match = matchFamily(current);
  if (match) return match;
  const activeLeak = current.split(/[.!?;,]|\bbut\b/i).some((clause) => externalOilLeak.test(clause)
    && !/\b(?:no|without|not|never|ruled out)\b/i.test(clause));
  if (activeLeak && serviceTiming.test(current) && !/\b(?:not|never) (?:right )?(?:after|since|following)\b/i.test(current)) {
    const family = oilLevelEvidence["oil-leak-after-service"];
    return { urgency: "UNDETERMINED", title: family.title, detail: family.requirements[0], ...describeDiagnosticCheck(family.checks[0]) };
  }
  if (activeLeak) {
    const { title: label, href } = mechanic100Sources.gmOilLeakIsolation;
    return {
      urgency: "UNDETERMINED",
      title: "Trace the oil leak back to the first wet point",
      detail: "Oil can run down the engine or along a shield before it drips. If the fluid is engine oil, common areas to inspect include the valve-cover sealing edge, the filter or its housing, and the drain-plug area. The drip location alone leaves the source open.",
      nextChecks: ["With the vehicle parked on level ground and the engine off, check the oil level using the owner’s manual and note how quickly the spot grows. Keep clear of hot parts and stay out from under the car. If the oil-pressure warning comes on, pull over safely and switch the engine off."],
      repairPaths: [repairOperations["repair-engine-oil-seal"].guidance],
      question: followUp ? undefined : "Did it start after an oil change, and is the engine oil level dropping?",
      sources: [{ label, href }],
    };
  }
}
