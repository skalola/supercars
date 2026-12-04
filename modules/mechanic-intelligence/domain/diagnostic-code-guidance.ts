import { getExhaustGuidance, incompatibleExhaustEquipment } from "./exhaust-emissions-guidance";
import { getVehicleCheckProgress } from "./vehicle-check-follow-up";
import { getAirAndBoostGuidance } from "./air-and-boost-guidance";
import { getEngineCombustionGuidance } from "./engine-combustion-guidance";
import type { ConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes, getDiagnosticCodeReference, readDiagnosticCodeTokens } from "./diagnostic-code-reference";
import { describeCatalogCode } from "./diagnostic-catalog-guidance";
import type { DiagnosticCatalogEntries } from "./diagnostic-catalog";
import { prioritizeDiagnosticInspections } from "./diagnostic-inspection-priorities";
import { getMisfireCheckProgress, movedMisfireCode } from "./powertrain-check-follow-up";
import { findVehicleDiagnosticReferences, isModuleScopedCode, type DiagnosticVehicleIdentity } from "./vehicle-diagnostic-references";
import { readScanCodeContext } from "./scan-module-context";
import { mechanic100Sources } from "./mechanic-100-sources";
import { repairOperations } from "./repair-operations";

const warningLamp = /\b(?:check[- ]engine (?:light|lamp)|malfunction indicator (?:light|lamp)|CEL|MIL)\b/i;
const flashing = /\b(?:flash(?:es|ing|ed)?|blink(?:s|ing|ed)?)\b/i;
const startupRattle = /\b(?:new |loud |metallic )+rattl\w*\b[^.!?]{0,24}\b(?:at |on |after )?(?:start[- ]?up|start\w*|crank\w*)\b|\b(?:timing chain|timing cover)\b[^.!?]{0,24}\b(?:loud |new )?rattl\w*\b/i;
const flashingLightSource = {
  label: "Honda owner’s manual example for a blinking engine warning",
  href: "https://techinfo.honda.com/rjanisis/pubs/om/ah/at202424iom/enu/details/131229047-15984.html",
};

export function getDiagnosticCodeGuidance(symptom: string, followUp: string | undefined, vehicle?: DiagnosticVehicleIdentity, catalog?: DiagnosticCatalogEntries, scanText?: string, fuelDrive?: ConsumerGuidance): ConsumerGuidance | undefined {
  const text = [symptom, followUp].filter(Boolean).join(". ");
  const codes = extractDiagnosticCodes(text);
  const originalMisfire = codes.find((entry) => getDiagnosticCodeReference(entry)?.family === "MISFIRE");
  const updatedMisfire = originalMisfire ? movedMisfireCode(originalMisfire, followUp) : undefined;
  const code = updatedMisfire ?? originalMisfire ?? codes.find((entry) => getDiagnosticCodeReference(entry) || isModuleScopedCode(entry))
    ?? codes.find((entry) => catalog?.[entry]) ?? codes[0];
  const entry = code ? getDiagnosticCodeReference(code) : undefined;
  const unnegated = text.replace(/\b(?:not|never|no)\s+(?:flash\w*|blink\w*)\b/gi, "");
  // Require a report about the warning lamp or a direct reply to the misfire question.
  const flashingLamp = unnegated.split(/[.!?]/).some((sentence) => warningLamp.test(sentence) && flashing.test(sentence));
  const latestReply = followUp?.trim().split(/\.\s+/).at(-1) ?? "";
  const flashingReply = entry?.family === "MISFIRE" && /^(?:yes[, ]+)?(?:now )?(?:it(?:['’]s| is| was| started) )?(?:flash(?:es|ing|ed)?|blink(?:s|ing|ed)?)(?: now)?[.!]?$/i.test(latestReply);
  if (flashingLamp || flashingReply) return {
    urgency: "IMMEDIATE",
    title: "Pull over safely if the check-engine light is flashing",
    detail: "A flashing engine warning can indicate an active misfire. If it is flashing now, pull over when safe, switch the engine off in a safe location, and arrange roadside assistance. Check your owner’s manual for instructions for your vehicle.",
    topic: "DIAGNOSTIC_CODE",
    sources: [flashingLightSource],
  };
  if (codes.some((candidate) => getDiagnosticCodeReference(candidate)?.family === "CAM_CRANK") && startupRattle.test(text)) {
    const { title: label, href } = mechanic100Sources.vwTimingSlip;
    return {
      urgency: "IMMEDIATE", topic: "DIAGNOSTIC_CODE",
      title: "Stop safely for a timing code with a new rattle",
      detail: "If you’re driving, pull over safely and switch off the engine. Avoid further starting attempts and arrange roadside assistance or a tow. Give the shop the exact code and tell them when the rattle started.",
      sources: [{ label, href }],
    };
  }
  if (!code) return undefined;
  const scoped = isModuleScopedCode(code);
  const vehicleReferences = findVehicleDiagnosticReferences(text, scoped ? [code] : codes, vehicle);
  const vehicleReported = Boolean(vehicle?.year) || /\b(?:19[8-9]\d|20[0-3]\d)\s+[a-z][a-z\d-]+\s+[a-z\d][\w-]+/i.test(text);
  const tokens = readDiagnosticCodeTokens(text);
  const displayCodes = (base: string) => {
    const details = [...new Set(tokens.filter((token) => token.base === base && token.detail).map(({ detail }) => `${base}-${detail}`))];
    return details.length ? details.join(", ") : base;
  };
  const detailCode = tokens.some((token) => token.detail);
  const suffixCheck = detailCode ? ["Keep the full code suffix from the scanner. The explanation covers the base code. The suffix and module can identify a more specific fault type."] : [];
  const catalogEntry = catalog?.[code];
  const fallback = catalogEntry ? describeCatalogCode(code, catalogEntry) : undefined;
  const extraCodes = codes.filter((other) => other !== code);
  const otherCodes = extraCodes.map((other) => {
    if (isModuleScopedCode(other)) return `${displayCodes(other)} — check the reporting module and vehicle`;
    const meaning = getDiagnosticCodeReference(other)?.meaning ?? catalog?.[other]?.title ?? "definition unavailable here";
    const scope = !getDiagnosticCodeReference(other) && catalog?.[other]?.scope === "MAKE" ? " (make reference)" : "";
    return `${displayCodes(other)} — ${meaning}${scope}`;
  });
  const otherSources = extraCodes.flatMap((other) => {
    if (isModuleScopedCode(other)) return [];
    const curated = getDiagnosticCodeReference(other);
    const imported = catalog?.[other];
    return curated?.sources ?? (imported ? [describeCatalogCode(other, imported).source] : []);
  });
  if (scoped) {
    const scan = readScanCodeContext(scanText ?? text, code);
    const supported = vehicleReferences.length > 0;
    const question = scan.ambiguous ? "Which exact code and reporting module appear together on the same scan line? If an earlier reading was wrong, start with “Correction:” and paste the corrected line."
      : !scan.suffix && !scan.module ? "What full code, including the suffix, and module name does your scanner show?"
      : !scan.suffix ? "What suffix does the scanner show after the code?"
      : !scan.module ? "Which control module reported this code?"
      : !vehicleReported ? "What’s the year, make, and model?"
      : !supported ? "What description and warning does the scanner show for that module?" : undefined;
    return {
      urgency: "UNDETERMINED", topic: "DIAGNOSTIC_CODE",
      title: supported && scan.module ? `${scan.rawCode} — ${scan.module}` : `${scan.rawCode} needs scan details`,
      detail: supported
        ? "The code and reporting module point to the reference below. Compare its vehicle requirements and have a shop confirm the fault before replacing parts."
        : "The reporting module and full code determine which vehicle-specific reference applies.",
      question, otherCodes, vehicleReferences, sources: otherSources,
    };
  }
  if (fallback && !entry) return {
    urgency: "UNDETERMINED", topic: "DIAGNOSTIC_CODE",
    title: `${displayCodes(code)} — ${fallback.meaning}`,
    detail: fallback.explanation,
    nextChecks: [...suffixCheck, ...fallback.nextChecks],
    otherCodes,
    vehicleReferences,
    question: followUp ? undefined : vehicleReported
      ? "Which module reported the code, and what symptom or warning did you notice?"
      : "What’s the year, make, model, and the symptom or warning you noticed?",
    sources: [...new Map([fallback.source, ...otherSources].map((source) => [source.href, source])).values()],
  };

  if (!entry) return {
    urgency: "UNDETERMINED",
    topic: "DIAGNOSTIC_CODE",
    title: vehicleReferences.length ? `${displayCodes(code)} — bulletin to review` : `${displayCodes(code)} needs an exact reference`,
    detail: "I don’t have a verified definition for this code here. The scanner’s full description and the vehicle or control module can help identify the right reference.",
    question: followUp ? undefined : vehicleReported
      ? "What description and module does your scanner show next to the code?"
      : "What vehicle is this for, and what description does your scanner show?",
    nextChecks: [...suffixCheck, "Save the scan report as shown, including the module name, the full code, and the scanner’s description. Those details narrow down which diagnostic reference applies."],
    otherCodes,
    sources: otherSources,
    vehicleReferences,
  };

  const lampReported = /\b(?:steady|solid|not flashing|not blinking)\b/i.test(text);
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
  const misfireProgress = entry.family === "MISFIRE" ? getMisfireCheckProgress(text, updatedMisfire) : undefined;

  const coolingProgress = entry.family === "COOLING" && followUp ? getVehicleCheckProgress("cooling", text) : undefined;
  const emissions = entry.exhaustFamily ? getExhaustGuidance(text, followUp, entry.exhaustFamily) : undefined;
  if (entry.exhaustFamily && emissions && incompatibleExhaustEquipment(entry.exhaustFamily, text)) return {
    ...emissions, topic: "DIAGNOSTIC_CODE", title: `${displayCodes(code)} — ${emissions.title}`,
    otherCodes, vehicleReferences, sources: [...entry.sources, ...otherSources],
  };
  const pumpDrive = code === "P0087" ? fuelDrive : undefined;
  const followUpProgress = misfireProgress ?? pumpDrive ?? (coolingProgress?.nextChecks || coolingProgress?.question ? coolingProgress : undefined);
  const leanUnderLoad = (code === "P0171" || code === "P0174")
    ? getAirAndBoostGuidance(text, (id) => id === "high-load-lean-condition") : undefined;
  const pattern = entry.family === "MISFIRE" && !misfireProgress && !vehicleReferences.length
    ? getEngineCombustionGuidance(text, true) : leanUnderLoad;
  const { checks, sources } = prioritizeDiagnosticInspections(codes, text, [...(pattern?.nextChecks ?? []), ...(emissions?.nextChecks ?? entry.nextChecks)]);
  return {
    urgency: "UNDETERMINED",
    topic: "DIAGNOSTIC_CODE",
    title: `${displayCodes(code)} — ${entry.meaning}`,
    detail: followUpProgress?.detail ?? detail,
    nextChecks: [...suffixCheck, ...(followUpProgress?.nextChecks ?? checks)],
    ...(entry.family === "CATALYST" ? { repairPaths: [
      repairOperations["repair-exhaust-leak"].guidance,
      repairOperations["replace-inefficient-catalyst"].guidance,
    ] } : {}),
    otherCodes,
    vehicleReferences,
    question: followUpProgress?.question ?? (followUpProgress ? undefined : question),
    pendingCheck: entry.family === "MISFIRE" ? "MISFIRE_TEST_RESULTS" : entry.family === "COOLING" ? "COOLING_OBSERVATION" : undefined,
    sources: [...new Map(
      [...(followUpProgress?.sources ?? []), ...(emissions?.sources ?? []), ...(pattern?.sources ?? []), ...sources, ...entry.sources, ...otherSources].map((source) => [source.href, source]),
    ).values()],
  };
}
