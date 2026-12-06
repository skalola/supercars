import { getWheelTireGuidance } from "./wheel-tire-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { getVehicleCheckProgress } from "./vehicle-check-follow-up";
import { getDrivelineChassisGuidance } from "./driveline-chassis-guidance";

const handlingSource = { label: "Michelin vehicle handling and vibration reference", href: "https://www.michelinman.com/auto/auto-tips-and-advice/tire-damage/handling-problems" };

export function triageUnresolvedSymptom(message: string, followUp?: string): ConsumerGuidance | undefined {
  const underBraking = /\b(?:when (?:i )?brak\w*|while brak\w*|under brak\w*|only (?:when )?brak\w*)\b/i.test(message);
  const observed = message.split(/[.!?;]|\bbut\b/i).filter(clause => !/\b(?:no longer|never|doesn['’]t|didn['’]t|if)\b|\bno (?:shake|vibration|rattle|ticking|knock)/i.test(clause));
  const idleShake = /\b(?:shakes?|shaking|vibrat\w*|shudders?) (?:at idle|while idling)\b/i;
  if (!underBraking && observed.some(clause => idleShake.test(clause))) {
    const smoother = observed.some(clause => /\b(?:smooths? out|goes away)\b.{0,40}\b(?:gas|throttle|rpm|revs|accelerat\w*)\b/i.test(clause));
    const engineSound = observed.flatMap(clause => {
      const match = /^(?:the|my) engine sounds (steady|uneven)(?:$|,)/.exec(clause.trim().toLowerCase());
      return match ? [match[1]] : [];
    });
    const quality = new Set(engineSound).size === 1 ? engineSound[0] : undefined;
    if (quality) return {
      urgency: "UNDETERMINED", title: quality === "steady" ? "Trace how the vibration reaches the cabin" : "Check the uneven idle first",
      detail: quality === "steady" ? "You hear a steady engine while the car shakes. Ask the shop to verify idle quality and then inspect how vibration reaches the body through the mounts."
        : "You hear the engine running unevenly while it shakes. Start with idle quality and cylinder contribution before attributing the vibration to a mount.",
      nextChecks: ["Tell the shop whether the engine was cold or warm when you felt the shake so it can check under the same conditions."],
      sources: [],
    };
    return { urgency: "UNDETERMINED", title: "Narrow down the vibration at idle", ownerPrompt: "IDLE_SOUND",
      detail: smoother ? "The change above idle helps narrow the check to how the engine runs and transmits vibration at idle."
        : "A shake at idle can come from uneven engine running or vibration transmitted through the mounts.",
      nextChecks: ["Have the shop compare idle quality and vibration through the engine mounts at the temperature where it happens."],
      question: smoother || /\b(?:steady|fluctuat\w*|rpm (?:drops|rises))\b/i.test(message) ? undefined
        : "When it shakes, does the engine sound uneven or does it sound steady while the cabin vibrates?",
      sources: [] };
  }
  const startNoise = /\b(?:rattl\w*|tick\w*|knock\w*)\b[^.!?]{0,55}\b(?:cold starts?|cold startup|starting cold)\b|\bcold starts?\b[^.!?]{0,55}\b(?:rattl\w*|tick\w*|knock\w*)\b/i;
  if (observed.some(clause => startNoise.test(clause) || /^(?:the |my )?noise (?:occurs|starts) (?:on|at) cold startup$/i.test(clause.trim()))) {
    const fadeTime = observed.map(clause => /^(?:it|the (?:noise|sound|rattle)) (?:fades?|stops?|goes away) ((?:after|within) (?:a|a few|one|two|three|four|five|ten|\d+) seconds?)$/i.exec(clause.trim())?.[1]).find(Boolean);
    const persists = observed.some(clause => /^(?:it|the (?:noise|sound|rattle)) (?:persists?|continues?|lasts?) (?:as (?:it|the engine) warms up|even (?:when|once) warm)$/i.test(clause.trim()));
    if (Boolean(fadeTime) !== persists) return {
      urgency: "UNDETERMINED", title: fadeTime ? "Listen from the first cold start" : "Trace the noise through warm-up",
      detail: fadeTime ? `You heard it fade ${fadeTime}. A shop may miss the sound on a warm restart, so describe the first cold start and how long the noise lasts.`
        : "The noise continues as the engine warms. Give the shop that detail so it can compare where the sound comes from cold and during warm-up.",
      nextChecks: ["Share a recording if you already have one and describe where you heard it."], sources: [],
    };
    return {
      urgency: "UNDETERMINED", title: "Trace the noise at cold startup",
      detail: "When a sound starts with a cold engine, its duration helps the shop decide when to listen for it.",
      nextChecks: ["Tell the shop when the sound starts and fades so it can inspect the engine cold. Share a recording if you already have one."],
      question: /\b(?:seconds?|fades?|stops?|goes away|persists?|continues?)\b/i.test(message) ? undefined
        : "Does the noise fade as soon as the engine starts, or continue as it warms up?",
      sources: [],
    };
  }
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
