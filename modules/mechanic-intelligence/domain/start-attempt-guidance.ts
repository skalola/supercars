import type { ConsumerGuidance } from "./consumer-guidance";
import { observedDiagnosticFamilies } from "./driver-observations";
import { engineCombustionEvidence } from "./engine-combustion-evidence";
import { describeFamilyGuidance } from "./family-symptom-guidance";
import { measurementRevision } from "./measurement-report";
import { mechanic100Sources } from "./mechanic-100-sources";

const startAttempt = /\b(?:crank(?:s|ing|ed)?|start attempts?|(?:try|trying|tried) (?:to start|starting)|when (?:i |we )?start|during start[- ]?up|turn(?:ed|ing)? (?:the )?key)\b/;
const cadence = /\b(?:uneven(?:ly)?|irregular(?:ly)?|in bursts|in spurts|speeds up and slows down)\b/;
const rotation = /\b(?:engine|motor) (?:spins?|turns?(?: over)?|cranks?)\b|\bcrank(?:s|ing|ed)?\b/;
const reset = /\b(?:clock|radio|dash(?:board)?|cluster|display)\s+(?:(?:also|briefly|keeps?)\s+)?(?:reset\w*|reboot\w*|restart\w*|goes blank|went blank)\b/;
const dim = /\b(?:headlights?|(?:dash|dashboard) lights?)\s+(?:(?:go|went|become|became)\s+)?(?:dim(?:med)?|fade[ds]?|flicker\w*)\b/;
const notReported = /\b(?:if|hypothetically|never|not|doesn't|didn't|no longer)\b/;
const unloaded = /\b(?:(?:everything|engine|ignition|accessories) (?:was |were )?(?:switched |turned )?off|at rest|before (?:starting|cranking)|open[- ]circuit)\b/;

export function getStartAttemptGuidance(symptom: string, followUp?: string): ConsumerGuidance | undefined {
  const report = [symptom, followUp].filter(Boolean).join(". ");
  const current = measurementRevision(report)?.text ?? report;
  const events = current.split(/[!?;\n]|\.(?!\d)/).filter(s => startAttempt.test(s) && !notReported.test(s));
  if (!events.length) return undefined;
  if (events.some(s => reset.test(s) || dim.test(s))) {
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
  if (!events.some(s => rotation.test(s) && cadence.test(s)) || /\b(?:battery[- ]electric|fully electric|my ev)\b/.test(current)) return undefined;
  if (observedDiagnosticFamilies(current).has("low-cylinder-compression")) return describeFamilyGuidance(engineCombustionEvidence["low-cylinder-compression"]);
  return { urgency: "UNDETERMINED", title: "Check the uneven cranking rhythm",
    detail: "An uneven sound while the engine turns is a clue. It does not identify a weak cylinder or establish that the starter or battery failed.",
    nextChecks: ["Ask the shop to verify cranking speed and electrical supply first. If the rhythm is still uneven, it can compare relative compression and confirm an abnormal cylinder with a direct test before choosing a repair."],
    question: followUp ? undefined : "Did the engine eventually start, and was the uneven sound still there once it was running?",
    sources: [mechanic100Sources.densoStarter, mechanic100Sources.picoCompression].map(({ title: label, href }) => ({ label, href })) };
}
