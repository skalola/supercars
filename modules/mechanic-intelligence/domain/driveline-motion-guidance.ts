import { drivelineMotionEvidence } from "./driveline-motion-evidence";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { measurementRevision } from "./measurement-report";

export const matchDrivelineMotion = createFamilyMatcher(drivelineMotionEvidence);

export function getDrivelineMotionGuidance(message: string) {
  const match = matchDrivelineMotion(message);
  if (!match) return undefined;
  const guidance = describeFamilyGuidance(match.family);
  const report = measurementRevision(message)?.text ?? message;
  if (match.id === "outer-joint-click-on-turn") {
    const parked = report.split(/[.,!?;\n]|\bbut\b/i).some((clause) =>
      !/\b(?:not|never|no|without|doesn't|didn't|won't)\b/i.test(clause)
      && /\b(?:(?:even |also |only )?(?:while|when) (?:i(?:'m| am) |the (?:car|vehicle) is )?(?:parked|stationary|stopped)|at a standstill)\b/i.test(clause));
    if (parked) return { ...guidance, title: "Localize the click with the vehicle stationary",
      detail: "You hear it with the wheels stopped. That gives the shop a separate way to locate the sound before attributing it to a rotating axle.",
      nextChecks: ["Tell the shop the click occurs while parked. Have it localize the sound as the steering moves and check whether any rolling click is the same noise."] };
    return { ...guidance, question: /\b(?:rolling|moving|under power)\b/i.test(report) ? undefined : "From what you already noticed, did it click only while rolling or also while parked?" };
  }
  if (match.id === "driveshaft-speed-vibration" && /\b(?:no|without(?: a)?|does(?:n't| not) have a) (?:longitudinal )?(?:prop(?:eller)? ?shaft|drive ?shaft)\b/i.test(report)) {
    return { ...guidance, title: "Identify which rotating assembly follows road speed",
      detail: "With no longitudinal propeller shaft fitted, the comparison starts at the wheels, tires and the driven half-shafts on this vehicle.",
      nextChecks: ["Have the shop compare the vibration frequency with wheel speed, then inspect the matching assembly and check whether the vibration changes with torque."] };
  }
  return guidance;
}
