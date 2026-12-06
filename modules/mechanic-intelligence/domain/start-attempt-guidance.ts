import { startingLightObservation } from "./owner-observation";
import type { ConsumerGuidance } from "./consumer-guidance";
import { observedDiagnosticFamilies } from "./driver-observations";
import { engineCombustionEvidence } from "./engine-combustion-evidence";
import { describeFamilyGuidance } from "./family-symptom-guidance";
import { measurementRevision } from "./measurement-report";
import { mechanic100Sources } from "./mechanic-100-sources";

const keyTurn = /\b(?:turn(?:ed|ing|s)?|twist(?:ed|ing|s)?) (?:the |my |our )?(?:ignition )?key\b/;
const keyOtherUse = /\b(?:door|trunk|glove ?box|accessory|acc position|unlock\w*)\b/;
const starterRotation = /\bstarter(?: motor)? (?:is |was )?(?:turn(?:s|ing|ed)?|spin(?:s|ning)?|crank(?:s|ing|ed)?) (?:over )?(?:the )?(?:engine|motor)\b/;
const startAttempt = /\b(?:crank(?:s|ing|ed)?|start attempts?|(?:try|trying|tried) (?:to start|starting)|when (?:i |we )?start|during start[- ]?up)\b/;
const cadence = /\b(?:uneven(?:ly)?|irregular(?:ly)?|in bursts|in spurts|speeds up and slows down)\b/;
const alternatingSpeed = /\b(?:fast(?:er)?[\s,-]+(?:then |and then |and )?slow(?:er)?|slow(?:er)?[\s,-]+(?:then |and then |and )?fast(?:er)?)\b/;
const rotation = /\b(?:engine|motor) (?:spins?|turns?(?: over)?|cranks?)\b|\bcrank(?:s|ing|ed)?\b/;
const runningPhase = /\b(?:at idle|the idle|once (?:it|the engine) (?:starts|started)|while driving|on the highway)\b/;
const instrumentLoss = /\b(?:clock|radio|dash(?:board)?|(?:instrument )?cluster|display|gauges|instruments)\s+(?:(?:all|also|briefly|keeps?)\s+)*(?:reset\w*|reboot\w*|restart\w*|(?:go|goes|went) (?:blank|dark|black)|(?:blink|cut)(?:s|ed)? out)\b/;
const dim = /\b(?:headlights?|(?:dash|dashboard) lights?)\s+(?:(?:go|went|become|became)\s+)?(?:dim(?:med)?|fade[ds]?|flicker\w*)\b/;
const notReported = /\b(?:if|hypothetically|never|not|doesn't|didn't|no longer)\b/;
const unloaded = /\b(?:(?:everything|engine|ignition|accessories) (?:was |were )?(?:switched |turned )?off|at rest|before (?:starting|cranking)|open[- ]circuit)\b/;

function lightLossDuringStart(symptom: string, followUp?: string) {
  if (!followUp || !/\b(?:won't start|doesn't start|no[- ]start|start attempt)\b/.test(symptom)) return false;
  const startControl = /\b(?:press(?:ed|ing)?|push(?:ed|ing)?) (?:the |my )?(?:start |ignition )?button\b/.test(symptom)
    && !/\b(?:window|brake|horn|radio|lock|hazard|accessory)\b/.test(symptom);
  return followUp.split(/(?<=[.!?;])/).some(statement =>
    !/\b(?:and|but)\b/.test(statement) && startingLightObservation(statement) === "lost power"
    && (/\b(?:during (?:the|that) (?:start )?attempt|(?:as|when|while) (?:i|we) (?:tried to start|pressed the start button|turned the key))\b/.test(statement)
      || (startControl && /\b(?:as|when) (?:i|we) (?:pressed|pushed) it[.!]?\s*$/.test(statement))));
}

export function getStartAttemptGuidance(symptom: string, followUp?: string): ConsumerGuidance | undefined {
  const report = [symptom, followUp].filter(Boolean).join(". ");
  const current = measurementRevision(report)?.text ?? report;
  const events = current.split(/[!?;\n]|\.(?!\d)/).filter(sentence =>
    !notReported.test(sentence) && (startAttempt.test(sentence) || starterRotation.test(sentence)
      || (keyTurn.test(sentence) && !keyOtherUse.test(sentence))));
  if (lightLossDuringStart(symptom, followUp) || events.some(s => instrumentLoss.test(s) || dim.test(s))) {
    const off = (followUp ?? current).split(/[!?;]|\.(?!\d)/).some(s => unloaded.test(s) && !notReported.test(s));
    return { urgency: "UNDETERMINED", title: "Check the low-voltage supply during the start attempt",
      detail: off ? "A reading taken with the vehicle switched off cannot rule out a poor connection. A cable or ground can show excessive voltage drop under starting load even if the resting voltage looks normal."
        : "A display reset or dimming lights during startup makes the supply under load worth checking. A voltage reading taken at another time cannot show what happened during the attempt.",
      nextChecks: ["Have the shop record battery voltage under the starting load and measure voltage drop along the supply and ground paths during that same event, using the vehicle’s specifications."],
      question: followUp || off ? undefined : /\b(?:volt(?:age|s)?|reading|measured|\d\s*v)\b/.test(current)
        ? "Was the voltage measured during the attempt, or with the vehicle switched off?"
        : "Did the engine turn when the lights dimmed or the display reset?",
      pendingCheck: "BATTERY_TESTS", sources: [mechanic100Sources.densoStarter, mechanic100Sources.vwLoadedDrop].map(({ title: label, href }) => ({ label, href })) };
  }
  const unevenRotation = events.some(event => event.split(/\b(?:but|whereas)\b/).some(clause =>
    !runningPhase.test(clause) && (rotation.test(clause) || starterRotation.test(clause))
      && (cadence.test(clause) || alternatingSpeed.test(clause))));
  if (!unevenRotation || /\b(?:battery[- ]electric|fully electric|my ev)\b/.test(current)) return undefined;
  if (observedDiagnosticFamilies(current).has("low-cylinder-compression")) return describeFamilyGuidance(engineCombustionEvidence["low-cylinder-compression"]);
  return { urgency: "UNDETERMINED", title: "Check the uneven cranking rhythm",
    detail: "An uneven sound while the engine turns is a clue. It does not identify a weak cylinder or establish that the starter or battery failed.",
    nextChecks: ["Ask the shop to verify cranking speed and electrical supply first. If the rhythm is still uneven, it can compare relative compression and confirm an abnormal cylinder with a direct test before choosing a repair."],
    question: followUp ? undefined : "Did the engine eventually start, and was the uneven sound still there once it was running?",
    sources: [mechanic100Sources.densoStarter, mechanic100Sources.picoCompression].map(({ title: label, href }) => ({ label, href })) };
}
