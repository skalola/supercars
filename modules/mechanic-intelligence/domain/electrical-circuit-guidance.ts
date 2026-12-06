import type { ConsumerGuidance } from "./consumer-guidance";
import { electricalCircuitEvidence } from "./electrical-circuit-evidence";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";

const matchElectrical = createFamilyMatcher(electricalCircuitEvidence);
const switchedOn = /\b(?:when|whenever|every time|as soon as) (?:i|we) (?:turn|turned|switch|switched) (?:on\b|[^.!?,]{1,32} on\b)|\b(?:when|whenever) (?:the )?[\w -]{1,28} (?:turns|comes|kicks) on\b/i;
const tractionCircuit = /\b(?:traction[- ](?:battery|pack|fuse)|high[- ]voltage (?:fuse|circuit|battery)|pyro[- ]?fuse|orange cables?)\b/i;
const totalBlackout = /\b(?:all (?:the )?(?:electrical power|electrics) (?:cuts? out|went out|died)|lost all electrical power)\b/i;
const onRoad = /\b(?:while (?:i (?:was|am) )?driving|on the highway|at speed)\b/i;
const drivingReply = /^(?:(?:yes|only)[, ]+)?(?:(?:it|this) (?:happens?|happened) )?(?:while (?:i (?:was|am) )?driving|on the highway|at speed)[.! ]*$/i;

// A request to uprate a protective device can be answered without diagnosing a failed load.
export function fuseProtectionGuidance(current: string, previous = ""): ConsumerGuidance | undefined {
  if (!/\bfuses?\b/i.test(current + " " + previous)) return;
  const unsafeSubstitution = /\b(?:larger|bigger|stronger|heavier|higher(?:[- ](?:amp(?:erage)?|rated|rating))?)\s+(?:one|fuse)\b|\b(?:upsize|uprate|bypass)\s+(?:it|(?:the |this |that )?fuse)\b/i.test(current);
  if (!unsafeSubstitution) return;
  if (tractionCircuit.test(current + " " + previous)) return {
    urgency: "UNDETERMINED", title: "Leave the high-voltage protective device closed",
    detail: "Do not bypass or uprate it. Have a qualified high-voltage technician identify the protected circuit.",
    sources: [{ label: "NHTSA electric and hybrid vehicle safety", href: "https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles" }],
  };
  const guidance = describeFamilyGuidance(electricalCircuitEvidence["fuse-repeatedly-opens"]);
  return { ...guidance, title: "Use the specified fuse type and rating",
    detail: guidance.detail + " If the correct fuse opens again, a short circuit or an overloaded device could be drawing excessive current. The open fuse alone cannot distinguish them." };
}

export function reportsElectricalSmoke(message: string) {
  return message.split(/[.!?;,\n]|\b(?:but|and)\b/i).some((clause) => {
    const smoke = /\b(?:smoke (?:is )?(?:coming |pouring )?from (?:the )?(?:fuse ?box|fuse panel|wiring harness|dashboard|(?:dash |cabin |air )?vents?)|(?:(?:traction |high[- ]voltage |ev )?battery|fuse ?box|fuse panel|wiring harness) (?:is |started )?smoking)\b/i.exec(clause);
    return smoke && !/\b(?:no|never|not|without|if|isn't|wasn't)\b/i.test(clause.slice(0, smoke.index));
  });
}

export function getElectricalCircuitGuidance(message: string, followUp?: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  const reported = current.split(/[.!?;,\n]|\bbut\b/i).filter((part) => !/\b(?:no|never|not|without|if|didn't|doesn't)\b/i.test(part));
  const completeLoss = reported.some((part) => totalBlackout.test(part));
  if (reported.some((part) => totalBlackout.test(part) && onRoad.test(part)) || (completeLoss && followUp && drivingReply.test(followUp.trim()))) {
    const { title: label, href } = mechanic100Sources.gmIntermittentPower;
    return { urgency: "IMMEDIATE", title: "Stop safely after an electrical blackout while driving",
      detail: "Pull over as soon as it’s safe and arrange roadside assistance. Keep the vehicle parked even if power returns. Tell the shop whether the engine, steering assistance or lights were affected.", sources: [{ label, href }] };
  }
  const match = matchElectrical(message);
  if (!match) return undefined;
  if (tractionCircuit.test(current)) return {
    urgency: "UNDETERMINED", title: "Identify the high-voltage circuit before testing",
    detail: "Leave traction-battery connections and protective devices closed. Have a qualified high-voltage technician identify the affected circuit from the vehicle and exact warning.",
    sources: [{ label: "NHTSA electric and hybrid vehicle safety", href: "https://www.nhtsa.gov/vehicle-safety/electric-and-hybrid-vehicles" }],
  };
  if (match.id === "fuse-repeatedly-opens") {
    if (reported.some((part) => switchedOn.test(part))) return describeFamilyGuidance(match.family, match.family.checks[1]);
    return { ...describeFamilyGuidance(match.family),
      question: followUp ? undefined : "What does the fuse protect, and did it blow as soon as power came on or only when you switched something on?" };
  }
  const guidance = describeFamilyGuidance(match.family);
  if (completeLoss && !followUp) return { ...guidance, question: "Did all electrical power cut out while driving or while the vehicle was parked?" };
  return guidance;
}
