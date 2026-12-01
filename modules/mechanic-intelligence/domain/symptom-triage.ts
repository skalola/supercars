import type { ConsumerGuidance } from "./consumer-guidance";
import { getVehicleCheckProgress } from "./vehicle-check-follow-up";

const handlingSource = { label: "Michelin vehicle handling and vibration reference", href: "https://www.michelinman.com/auto/auto-tips-and-advice/tire-damage/handling-problems" };
const heavyDutySource = { label: "Freightliner example of an SPN/FMI fault display", href: "https://dtnacontent-dtna.prd.freightliner.com/content/dam/dtna-servicelit/dtna/pspdfs/f545000/f545601.pdf" };

export function triageUnresolvedSymptom(message: string, hasFollowUp: boolean): ConsumerGuidance | undefined {
  const heavyDuty = /\bSPN\s*[:#-]?\s*(\d{1,6})(?:\s*[,/–-]?\s*FMI\s*[:#-]?\s*(\d{1,2}))?\b/i.exec(message);
  if (heavyDuty) {
    const [, spn, fmi] = heavyDuty;
    return {
      urgency: "UNDETERMINED",
      title: fmi ? `Identify the module for SPN ${spn} / FMI ${fmi}` : `Find the FMI for SPN ${spn}`,
      detail: "The heavy-duty scan format uses an SPN and FMI together. Capture the reporting controller or source address and the exact scanner description so the correct engine or vehicle manual can be checked.",
      question: hasFollowUp ? undefined : fmi ? "What truck and engine is this for, and which module showed the fault?"
        : "What FMI and module does the dash or scanner show next to the SPN?",
      sources: [heavyDutySource],
    };
  }

  if (/\b(?:steering wheel|car|truck|vehicle)\b.{0,35}\b(?:shak\w*|vibrat\w*|shimm\w*)\b|\b(?:shak\w*|vibrat\w*|shimm\w*)\b.{0,30}\b(?:steering wheel|mph|km\/h|at speed|under braking)\b/i.test(message)) {
    const underBraking = /\b(?:when (?:i )?brak\w*|while brak\w*|under brak\w*|only (?:when )?brak\w*)\b/i.test(message);
    const progress = underBraking ? getVehicleCheckProgress("brakes", message) : undefined;
    return {
      urgency: "UNDETERMINED",
      title: underBraking ? "Start with a brake and wheel inspection" : "Narrow down when the vibration occurs",
      detail: progress?.detail ?? (underBraking
        ? "A vibration tied to brake application should be investigated as a braking or wheel issue. Note whether you felt it in the pedal, steering wheel, or seat."
        : "A vibration at one road-speed range can point toward a wheel or tire issue. A vibration tied to braking calls for different checks. Use what you already observed to distinguish the two."),
      nextChecks: progress?.nextChecks ?? [underBraking
        ? "Tell the shop when the vibration occurs and whether there was pulling, noise, or a brake warning."
        : "Give the shop the speed range and note whether it changed with braking or acceleration. Ask it to inspect the tires and wheels before choosing parts."],
      question: hasFollowUp ? undefined : "What speed were you at, and did you feel it through the steering wheel, pedals, or seat?",
      pendingCheck: underBraking && !progress ? "BRAKE_INSPECTION" : progress?.pendingCheck,
      sources: [handlingSource, ...(progress?.sources ?? [])],
    };
  }
  return undefined;
}
