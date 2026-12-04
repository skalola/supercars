import { lossOfSafeRoadSpeed } from "./vehicle-urgent-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { electricPropulsionEvidence } from "./electric-propulsion-evidence";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";

export const matchElectricPropulsion = createFamilyMatcher(electricPropulsionEvidence);
const ready = electricPropulsionEvidence["hybrid-ready-mode-unavailable"];
const limited = electricPropulsionEvidence["electric-power-limitation"];
const stopDisplay = /\b(?:dash|display|warning) (?:now )?(?:says|reads) (?:to )?stop safely(?: now)?\b/i;
const dimmed = /\b(?:dash(?:board)?|display|cluster) (?:lights? )?(?:went dark|dimmed|restarted|reset|reboots?)\b/i;
const readyOn = /\bready (?:light |indicator )?(?:is on|came on|stays on|lit up)\b/i;
const thermalWarning = /\b(?:(?:ev system|traction battery|battery temperature) (?:is |was )?(?:cold|hot|low temperature|high temperature)|(?:battery|ev system) temperature warning)\b/i;
const lowCharge = /\b(?:(?:battery |traction battery )?charge (?:is |was )?low|low[- ](?:battery[- ])?charge (?:warning|message)|charge now)\b/i;
const serviceWarning = /\b(?:propulsion (?:service|fault|warning)|service (?:the )?(?:ev|electric vehicle) system|check electric vehicle system|still limited after charging)\b/i;
const clauses = /[.!?;,\n]|\b(?:but|and)\b/i;

function reported(text: string, pattern: RegExp) {
  return text.split(clauses).some(clause => {
    const hit = pattern.exec(clause);
    return hit && !/\b(?:no|never|not|without|if|didn't|don't|doesn't)\b/i.test(clause.slice(0, hit.index));
  });
}

export function reportsElectricPropulsionCheck(message: string) {
  return [readyOn, dimmed, thermalWarning, lowCharge, serviceWarning, lossOfSafeRoadSpeed, stopDisplay].some(pattern => pattern.test(message));
}

export function getElectricPropulsionGuidance(symptom: string, followUp?: string): ConsumerGuidance | undefined {
  const update = measurementRevision(followUp ?? "")?.text ?? followUp;
  const match = (update && matchElectricPropulsion(update)) || matchElectricPropulsion(symptom);
  const current = update?.split(/\.\s+/).findLast(reportsElectricPropulsionCheck) ?? update ?? symptom;
  const report = update ?? symptom;
  const electricContext = match || /\b(?:ev|hybrid|electric vehicle|electric car)\b/i.test(symptom);
  if (electricContext && reported(report, stopDisplay)) return {
    urgency: "IMMEDIATE", title: "Pull over safely for the loss of propulsion",
    detail: "Move out of traffic as soon as it is safe, follow any stop instructions on the display and arrange roadside assistance. Keep the vehicle parked until assessed.",
    sources: [mechanic100Sources.nissanPowerLimit].map(({ title: label, href }) => ({ label, href })),
  };
  if (!match) return undefined;
  if (match.id === "hybrid-ready-mode-unavailable") {
    if (reported(current, readyOn) && !/\b(?:went (?:back )?out|went off|flashing|flashes|only briefly)\b/i.test(current)) return {
      ...describeFamilyGuidance(ready), title: "Ready is on even though the engine is quiet",
      detail: "An illuminated Ready indicator can mean the hybrid is able to move in electric mode. Keep it secured in Park. Report any warning or difficulty selecting drive separately.",
      nextChecks: ["Use the exact indicator and message in your vehicle’s manual. If it cannot engage drive or shows a stop warning, keep it parked and arrange assistance."],
    };
    const dim = reported(current, dimmed);
    return { ...describeFamilyGuidance(ready, ready.checks[dim ? 1 : 0]), pendingCheck: "ELECTRIC_PROPULSION",
      question: followUp || dim ? undefined : "On the last attempt, did Ready stay off with a steady dash, or did the dash dim or restart?" };
  }
  const temperature = reported(current, thermalWarning);
  const charge = reported(current, lowCharge);
  const check = reported(current, serviceWarning) ? limited.checks[3]
    : temperature && charge ? limited.checks[0] : temperature ? limited.checks[2] : charge ? limited.checks[1] : limited.checks[0];
  return { ...describeFamilyGuidance(limited, check), pendingCheck: "ELECTRIC_PROPULSION",
    question: followUp || check !== limited.checks[0] ? undefined : "What exact message appeared with the power limit, and what charge level did the dash show?" };
}
