import { brakeEvidence } from "./brake-evidence";
import type { ConsumerGuidance } from "./consumer-guidance";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";

export const matchBrakeFamily = createFamilyMatcher(brakeEvidence);
const beforeStartup = /\b(?:before (?:start(?:up|ing)|i start)|(?:with|when|while) (?:the )?(?:engine|car|ignition|vehicle) (?:was |is )?off)\b/i;
const duringOperation = /\b(?:while (?:driving|braking|moving)|on the road|engine (?:is |was )?running|in ready mode|after (?:start(?:up|ing)|i start))\b/i;
const impaired = /\b(?:takes? longer to stop|braking is weaker|(?:stopping|braking) distance (?:has )?increased|(?:can(?:not|'t)|could(?: not|n't)) stop (?:the car|the vehicle)|(?:car|vehicle) (?:will not|won't) stop|(?:hard|difficult) to (?:stop|keep (?:it|the car) straight)|can(?:not|'t) (?:keep (?:it|the car) straight|stop (?:safely|normally)))\b/i;
const redWarning = /\bred (?:service )?brake(?: system)? (?:light|warning|indicator)\b/i;
const negated = /\b(?:no|never|not|without|didn't|isn't|doesn't)\b/i;

function reportsActive(text: string, pattern: RegExp) {
  const report = text.replace(/\boff and on\b/gi, "intermittent");
  return report.split(/[.!?;,\n]|\b(?:and|but)\b/i).some((clause) => {
    const hit = pattern.exec(clause);
    if (!hit || negated.test(clause.slice(0, hit.index))) return false;
    return !/^\s+(?:(?:has |is |was )?(?:off|out|gone)|went out|never came on|is not on)\b/i.test(clause.slice(hit.index + hit[0].length));
  });
}

export function reportsWheelSpeedDropout(message: string) {
  return reportsActive(message, /\b(?:one|left front|right front|left rear|right rear|front left|front right|rear left|rear right) wheel speed (?:drops? (?:out|to zero)|reads? zero)\b/i);
}

export function getBrakeGuidance(message: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  const match = matchBrakeFamily(message);
  const hard = match?.id === "hard-brake-pedal" || (/\bpedal\b/i.test(message) && matchBrakeFamily(message, id => id === "hard-brake-pedal"));
  const offOnly = beforeStartup.test(current) && !duringOperation.test(current);
  if (reportsActive(current, redWarning) || (/\b(?:brak\w*|abs)\b/i.test(message) && reportsActive(current, impaired))
    || (hard && !offOnly)) {
    const sources = [mechanic100Sources.hondaBrakePedalSafety, ...(hard ? [mechanic100Sources.nhtsaBrakeVacuum] : [])];
    return { urgency: "IMMEDIATE", title: "Stop safely and arrange a brake inspection",
      detail: "If driving, pull over as soon as it is safe. Keep the vehicle parked and arrange roadside assistance or towing. Tell the shop about the pedal effort, warning lamps and any change in stopping or steering.",
      sources: sources.map(({ title: label, href }) => ({ label, href })) };
  }
  if (!match) return undefined;
  if (match.id === "intermittent-abs-warning") {
    const dropout = reportsWheelSpeedDropout(current);
    return { ...describeFamilyGuidance(match.family, match.family.checks[dropout ? 1 : 0]), pendingCheck: "BRAKE_INSPECTION",
      question: dropout ? undefined : "If you already have an ABS scan, did it record one wheel speed dropping out while the others kept turning?" };
  }
  return describeFamilyGuidance(match.family);
}
