import { getWheelTireGuidance } from "./wheel-tire-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { getVehicleCheckProgress } from "./vehicle-check-follow-up";
import { getDrivelineChassisGuidance } from "./driveline-chassis-guidance";

const handlingSource = { label: "Michelin vehicle handling and vibration reference", href: "https://www.michelinman.com/auto/auto-tips-and-advice/tire-damage/handling-problems" };

export function triageUnresolvedSymptom(message: string, followUp?: string): ConsumerGuidance | undefined {
  const underBraking = /\b(?:when (?:i )?brak\w*|while brak\w*|under brak\w*|only (?:when )?brak\w*)\b/i.test(message);
  const chassis = underBraking ? undefined : getDrivelineChassisGuidance(message);
  if (chassis) return chassis;
  const tires = underBraking ? undefined : getWheelTireGuidance(message, followUp);
  if (tires) return tires;
  if (/\b(?:steering wheel|car|truck|vehicle)\b.{0,35}\b(?:shak\w*|vibrat\w*|shimm\w*)\b|\b(?:shak\w*|vibrat\w*|shimm\w*)\b.{0,30}\b(?:steering wheel|mph|km\/h|at speed|under braking)\b/i.test(message)) {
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
      question: followUp ? undefined : "What speed were you at, and did you feel it through the steering wheel, pedals, or seat?",
      pendingCheck: underBraking && !progress ? "BRAKE_INSPECTION" : progress?.pendingCheck,
      sources: [handlingSource, ...(progress?.sources ?? [])],
    };
  }
  return undefined;
}
