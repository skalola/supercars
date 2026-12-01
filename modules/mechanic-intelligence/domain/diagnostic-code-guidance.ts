import type { ConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes, getDiagnosticCodeReference } from "./diagnostic-code-reference";
import { prioritizeDiagnosticInspections } from "./diagnostic-inspection-priorities";
import { findVehicleDiagnosticReferences, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";

const warningLamp = /\b(?:check[- ]engine (?:light|lamp)|malfunction indicator (?:light|lamp)|CEL|MIL)\b/i;
const flashing = /\b(?:flash(?:es|ing|ed)?|blink(?:s|ing|ed)?)\b/i;
const flashingLightSource = {
  label: "Honda owner’s manual example for a blinking engine warning",
  href: "https://techinfo.honda.com/rjanisis/pubs/om/ah/at202424iom/enu/details/131229047-15984.html",
};

export function getDiagnosticCodeGuidance(symptom: string, followUp: string | undefined, vehicle?: DiagnosticVehicleIdentity): ConsumerGuidance | undefined {
  const text = [symptom, followUp].filter(Boolean).join(". ");
  const codes = extractDiagnosticCodes(text);
  const code = codes.find((entry) => getDiagnosticCodeReference(entry)?.family === "MISFIRE") ?? codes[0];
  const entry = code ? getDiagnosticCodeReference(code) : undefined;
  const unnegated = text.replace(/\b(?:not|never|no)\s+(?:flash\w*|blink\w*)\b/gi, "");
  // Require a report about the warning lamp or a direct reply to the misfire question.
  const flashingLamp = unnegated.split(/[.!?]/).some((sentence) => warningLamp.test(sentence) && flashing.test(sentence));
  const latestReply = followUp?.trim().split(/\.\s+/).at(-1) ?? "";
  const flashingReply = entry?.family === "MISFIRE" && /^(?:yes[, ]+|it(?:['’]s| is| was) )?(?:flash(?:es|ing|ed)?|blink(?:s|ing|ed)?)[.!]?$/i.test(latestReply);
  if (flashingLamp || flashingReply) return {
    urgency: "IMMEDIATE",
    title: "Pull over safely if the check-engine light is flashing",
    detail: "A flashing engine warning can indicate an active misfire. If it is flashing now, pull over when safe, switch the engine off in a safe location, and arrange roadside assistance. Check your owner’s manual for instructions for your vehicle.",
    topic: "DIAGNOSTIC_CODE",
    sources: [flashingLightSource],
  };
  if (!code) return undefined;
  const vehicleReferences = findVehicleDiagnosticReferences(text, codes, vehicle);
  const vehicleReported = Boolean(vehicle?.year) || /\b(?:19[8-9]\d|20[0-3]\d)\s+[a-z][a-z\d-]+\s+[a-z\d][\w-]+/i.test(text);

  if (!entry) return {
    urgency: "UNDETERMINED",
    topic: "DIAGNOSTIC_CODE",
    title: `${code} needs an exact reference`,
    detail: "I don’t have a verified definition for this code here. The scanner’s full description and the vehicle or control module can help identify the right reference.",
    question: followUp ? undefined : vehicleReported
      ? "What description and module does your scanner show next to the code?"
      : "What vehicle is this for, and what description does your scanner show?",
    sources: [],
    vehicleReferences,
  };

  const lampReported = /\b(?:steady|solid|not flashing|not blinking)\b/i.test(text);
  const extraCodes = codes.filter((other) => other !== code);
  const otherCodes = extraCodes.map((other) => {
    const reference = getDiagnosticCodeReference(other);
    return reference ? `${other} — ${reference.meaning}` : `${other} — definition unverified here`;
  });
  const question = entry.family === "MISFIRE" && !lampReported && !followUp
    ? "Is the check-engine light steady or flashing?"
    : !vehicleReported && (!followUp || (lampReported && !/\b(?:not sure|don’t know|don't know)\b/i.test(followUp)))
      ? "What’s the year, make, model, and engine?"
      : undefined;
  const asksForPart = /\b(?:buy|order|replace|replacement|need a (?:part|coil|plug|sensor))\b/i.test(latestReply);
  const detail = asksForPart
    ? "I’d hold off on buying a part from this code alone. The checks below are how a shop can narrow down the cause."
    : entry.family === "MISFIRE" && /\b(?:steady|solid|not flashing|not blinking)\b/i.test(latestReply)
      ? "You reported a steady light. If it starts flashing, pull over safely and arrange assistance. For the misfire, start by saving the scan details so the shop can narrow down the cause."
      : entry.explanation;
  const { checks, sources } = prioritizeDiagnosticInspections(codes, text, entry.nextChecks);

  return {
    urgency: "UNDETERMINED",
    topic: "DIAGNOSTIC_CODE",
    title: `${code} — ${entry.meaning}`,
    detail,
    nextChecks: checks,
    otherCodes,
    vehicleReferences,
    question,
    sources: [...new Map(
      [...sources, ...entry.sources, ...extraCodes.flatMap((other) => getDiagnosticCodeReference(other)?.sources ?? [])].map((source) => [source.href, source]),
    ).values()],
  };
}
