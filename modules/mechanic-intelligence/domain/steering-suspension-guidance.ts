import type { ConsumerGuidance } from "./consumer-guidance";
import { createFamilyMatcher, describeFamilyGuidance } from "./family-symptom-guidance";
import { mechanic100Sources } from "./mechanic-100-sources";
import { measurementRevision } from "./measurement-report";
import { steeringSuspensionEvidence } from "./steering-suspension-evidence";

export const matchSteeringSuspension = createFamilyMatcher(steeringSuspensionEvidence);
const sudden = /\b(?:sudden(?:ly)?|all at once|all of a sudden|without warning|just (?:went|got))\b/i;
const straight = /\b(?:tracks?|drives?|goes|travels?) (?:perfectly |dead )?straight\b/i;
const needsCorrection = /\b(?:have to|need to|must) (?:hold|correct|countersteer)|\b(?:drifts?|pulls?) (?:left|right|to (?:one|the) side)\b/i;
const airEquipped = /\b(?:air suspension|air springs?|air ride|airmatic)\b/i;
const parkedDrop = /\b(?:drops?|sags?|sinks?|settles?|lowers?) (?:down )?(?:overnight|while parked)|\b(?:lower|low) (?:in the morning|after (?:being )?parked)\b/i;
const suspensionStop = /\b(?:stop[, ]+(?:the )?vehicle[, ]+too low|(?:suspension|ride height) (?:warning )?(?:says )?stop (?:safely|vehicle)|stop safely[^.!?]{0,22}suspension)\b/i;
const negated = /\b(?:no|not|never|without|doesn't|didn't|isn't|don't|if)\b/i;

function affirmed(text: string, pattern: RegExp) {
  const clauses = text.split(/[.!?;,\n]|\b(?:but|and)\b/i);
  const last = clauses.findLast(clause => pattern.test(clause));
  const match = last && pattern.exec(last);
  return Boolean(last && match && !negated.test(last.slice(0, match.index)));
}

export function getSteeringSuspensionGuidance(message: string, followUp?: string): ConsumerGuidance | undefined {
  const current = measurementRevision(message)?.text ?? message;
  const matched = matchSteeringSuspension(message);
  // A second complaint or scan code must not hide a reported interruption.
  const clauses = current.split(/[.!?;,\n]|\b(?:but|and(?! (?:out|goes)\b))\b/i);
  const steeringClauses = clauses.filter(clause => /\bsteering\b/i.test(clause) && !/\b(?:if|suppose|hypothetically)\b/i.test(clause));
  const interruption = steeringClauses.some(clause => matchSteeringSuspension(clause, id => id === "steering-assist-interruption"));
  const suddenEffort = steeringClauses.some(clause => affirmed(clause, sudden) && matchSteeringSuspension(clause, id => id === "heavy-steering"))
    || (matched?.id === "heavy-steering" && followUp && /^(?:yes[, ]+)?(?:suddenly|all of a sudden|without warning)\b/i.test(followUp.trim()));
  if (interruption || suddenEffort) {
    const source = mechanic100Sources.gmEpsInterruption;
    return { urgency: "IMMEDIATE", title: "Stop safely after a sudden change in steering effort",
      detail: "If driving, pull over as soon as it is safe. Keep the vehicle parked and arrange roadside assistance or towing, even if the assist returns. Save the exact warning and tell the shop when the effort changed.",
      sources: [{ label: source.title, href: source.href }] };
  }
  if (affirmed(current.replace(/stop,\s*vehicle/gi, "stop vehicle"), suspensionStop)) {
    const source = mechanic100Sources.mercedesLowHeight;
    return { urgency: "IMMEDIATE", title: "Stop safely for the suspension height warning",
      detail: "Follow the stop message, keep clear of the underside of the vehicle and arrange roadside assistance. A leveling system can change height while parked.",
      sources: [{ label: source.title, href: source.href }] };
  }
  if (!matched || matched.id === "steering-assist-interruption") return undefined;
  const { id, family } = matched;
  if (id === "steering-wheel-off-center") {
    if (affirmed(current, straight) && !affirmed(current, needsCorrection)) return describeFamilyGuidance(family, family.checks[1]);
    return { ...describeFamilyGuidance(family), question: followUp ? undefined : "On your last trip, did it track straight with the wheel crooked, or did you have to keep correcting a pull?" };
  }
  if (id === "uneven-ride-height") {
    if (affirmed(current, airEquipped) && !affirmed(current, /\b(?:steel|coil) springs? (?:only|instead)\b/i) && affirmed(current, parkedDrop)) return describeFamilyGuidance(family, family.checks[1]);
    return { ...describeFamilyGuidance(family), question: followUp ? undefined : "Does it have air suspension, and did the height change while it was parked?" };
  }
  if (id === "heavy-steering") return { ...describeFamilyGuidance(family), question: followUp ? undefined : "Did the effort change suddenly during a drive or gradually over several trips?" };
  return describeFamilyGuidance(family);
}
