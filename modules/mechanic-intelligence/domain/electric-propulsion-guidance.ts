import type { DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { lossOfSafeRoadSpeed } from "./vehicle-urgent-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { electricPropulsionEvidence } from "./electric-propulsion-evidence";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";

const matchFamily = createFamilyMatcher(electricPropulsionEvidence);
const ready = electricPropulsionEvidence["hybrid-ready-mode-unavailable"];
const limited = electricPropulsionEvidence["electric-power-limitation"];
const stopDisplay = /\b(?:dash|display|warning) (?:now )?(?:says|reads) (?:to )?stop safely(?: now)?\b/i;
const dimmed = /\b(?:dash(?:board)?|display|cluster) (?:lights? )?(?:went dark|dimmed|restarted|reset|reboots?)\b/i;
const readyOn = /\bready (?:light |indicator )?(?:is on|came on|stays on|lit up)\b/i;
const readyOffOrFlashing = /\b(?:ready(?: light| indicator)?|it|the (?:light|indicator)) (?:is (?:now )?off|is flashing|keeps flashing|flashes|went (?:back )?(?:out|off)|only (?:lit|came on) briefly)\b|\b(?:went (?:back )?out|went off|only briefly)\b/i;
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

const powerControl = /\b(?:start|power) button\b|\b(?:hit|tap(?:ped)?|press(?:ed)?|push(?:ed)?) (?:the )?power\b/i;
const accessory = /\b(?:radio|speakers?|stereo|fan|blower|window|audio|phone|screen)\b/i;
const quietStartup = /\b(?:silent|quiet|heard nothing|no engine sound|(?:didn't|did not|couldn't|could not|can't|cannot) hear (?:the |my |our )?(?:engine|motor)|(?:engine|motor) (?:made|makes) no (?:sound|noise))\b/i;

function reportsQuietStartup(text: string) {
  const sentences = text.split(/[.!?;\n]+/);
  return sentences.some((sentence, index) => {
    if (!sentence.split(clauses).some(clause => !accessory.test(clause) && reported(clause, powerControl))) return false;
    return [sentence, sentences[index + 1] ?? ""].some(observation => observation.split(clauses)
      .some(clause => !accessory.test(clause) && reported(clause, quietStartup)));
  });
}

// Ready status and dashboard symbols only have meaning on a compatible vehicle.
export function matchElectricPropulsion(message: string, vehicle?: DiagnosticVehicleIdentity) {
  const exact = matchFamily(message);
  if (exact) return exact;
  const hybrid = /\b(?:hybrid|phev|prius)\b/i.test(message)
    || (vehicle?.makeSlug === "toyota" && /^prius(?:-|$)/.test(vehicle.modelSlug ?? ""));
  const electric = hybrid || /\b(?:ev|bev|electric (?:car|vehicle)|(?:nissan|my|our) leaf)\b/i.test(message)
    || (vehicle?.makeSlug === "nissan" && vehicle.modelSlug === "leaf");
  if (!electric) return undefined;
  const current = measurementRevision(message)?.text ?? message;
  if (hybrid && reportsQuietStartup(current)) {
    return { id: "hybrid-ready-mode-unavailable", family: ready, askingReadyState: true };
  }
  const symbol = current.split(/[.!?;\n]/).some(sentence => reported(sentence, /\b(?:tortoise|turtle)\b/i)
    && /\b(?:dash(?:board)?|cluster|symbol|icon|indicator|warning light)\b/i.test(sentence)
    && !/\b(?:sticker|decal|toy|figurine|wallpaper)\b/i.test(sentence));
  if (symbol && reported(current, /\b(?:barely accelerates?|struggles? to accelerate|(?:lost|reduced|limited) power|power (?:is )?(?:reduced|limited))\b/i))
    return { id: "electric-power-limitation", family: limited };
}

export function reportsElectricPropulsionCheck(message: string) {
  return [readyOn, readyOffOrFlashing, dimmed, thermalWarning, lowCharge, serviceWarning, lossOfSafeRoadSpeed, stopDisplay].some(pattern => pattern.test(message));
}

export function getElectricPropulsionGuidance(symptom: string, followUp?: string, vehicle?: DiagnosticVehicleIdentity): ConsumerGuidance | undefined {
  const update = measurementRevision(followUp ?? "")?.text ?? followUp;
  const match = (update && matchElectricPropulsion(update, vehicle)) || matchElectricPropulsion(symptom, vehicle);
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
    if (reported(current, readyOn) && !readyOffOrFlashing.test(current) && !/\bflash(?:ing|es)\b/i.test(current)) return {
      ...describeFamilyGuidance(ready), title: "Ready is on even though the engine is quiet",
      detail: "An illuminated Ready indicator can mean the hybrid is able to move in electric mode. Keep it secured in Park. Report any warning or difficulty selecting drive separately.",
      nextChecks: ["Use the exact indicator and message in your vehicle’s manual. If it cannot engage drive or shows a stop warning, keep it parked and arrange assistance."],
    };
    const dim = reported(current, dimmed);
    return { ...describeFamilyGuidance(ready, ready.checks[dim ? 1 : 0]), pendingCheck: "ELECTRIC_PROPULSION",
      question: followUp || dim ? undefined : "askingReadyState" in match
        ? "While parked, did the Ready indicator light up and stay on, flash briefly, or stay off?"
        : "On the last attempt, did Ready stay off with a steady dash, or did the dash dim or restart?" };
  }
  const temperature = reported(current, thermalWarning);
  const charge = reported(current, lowCharge);
  const check = reported(current, serviceWarning) ? limited.checks[3]
    : temperature && charge ? limited.checks[0] : temperature ? limited.checks[2] : charge ? limited.checks[1] : limited.checks[0];
  return { ...describeFamilyGuidance(limited, check), pendingCheck: "ELECTRIC_PROPULSION",
    question: followUp || check !== limited.checks[0] ? undefined : "What exact message appeared with the power limit, and what charge level did the dash show?" };
}
