import type { ConsumerGuidance } from "./consumer-guidance";
import { extractDiagnosticCodes } from "./diagnostic-code-reference";
import { mechanic100Sources } from "./mechanic-100-sources";

const coilSource = { label: "Honda service example for isolating a cylinder misfire", href: "https://static.nhtsa.gov/odi/tsbs/2016/SB-10084296-2280.pdf#page=3" };
const cylinderSource = { label: "Honda service example for evaluating misfire causes", href: "https://static.nhtsa.gov/odi/tsbs/2021/MC-10191759-0001.pdf" };
const manualSource = { label: "GM manual transmission and clutch symptom reference", href: "https://static.nhtsa.gov/odi/tsbs/2014/SB-10056256-9312.pdf" };
const { gmShiftTrace, gmDelayedEngagement, hondaConverterTrace, sachsClutchSlip, gmShiftAdaptation,
  genesisShiftHarness, fordInternalClutchLeak } = mechanic100Sources;

const movedMisfire = /\b(?:misfire|fault|(?:misfire )?code)\b[^.!?]{0,24}\b(?:moved|followed|changed cylinders)\b/i;
const stayedMisfire = /\b(?:misfire|fault|code)\b[^.!?]{0,30}\b(?:stayed|didn't move|did not move|didn't follow|did not follow|on the same cylinder)\b|\b(?:same cylinder|still on cylinder)\b/i;
const swapReport = /\b(?:swapp?\w*|moved)\b[^.!?]{0,30}\b(?:coils?|(?:spark )?plugs?)\b/i;
const compressionReport = /\b(?:low compression|compression (?:is |was |tested )?(?:low|lower)|compression test failed)\b/i;
const negativeMove = /\b(?:not|never) (?:moved|followed)\b|\b(?:didn't|did not) (?:move|follow)\b/i;
const engineOff = /\b(?:engine (?:is |was )?off|engine (?:is |was )?stopped|motor off)\b/i;
const engineRunning = /\b(?:engine (?:is |was )?(?:on|running)|when running|while running)\b/i;
const easyShifting = /\b(?:shift\w* (?:fine|normally|smoothly|easily)|goes into gear (?:normally|easily))\b/i;
const difficultShifting = /\b(?:grind\w*|hard to shift|hard shift|won't go into gear|difficult to shift|bind\w*)\b/i;
const clutchEngagementObservation = /\b(?:already in gear|same gear|clutch pedal (?:was |is )?(?:up|released|fully released)|pedal fully released)\b/i;
const rpmFlare = /\b(?:rpms?|engine speed|revs?)\s+(?:rises?|flares?|jumps?|shoots up|climbs?)\b[^.!?]{0,26}\b(?:without (?:the car |the truck )?(?:speed(?:ing|s)? up|accelerat\w*|more speed|speed increasing)|but (?:the car |the truck )?(?:speed )?doesn't (?:increase|speed up|rise|accelerate))\b/i;
const delayInGear = /\b(?:takes (?:a few |several |\d+ )?(?:seconds|a while) to (?:engage|go into)|delayed engagement (?:into|in)) (?:drive|reverse)\b/i;
const flareDuringShift = /\b(?:rpms?|engine speed|revs?)\s+(?:rises?|flares?|jumps?|spikes?|shoots up)\b[^.!?]{0,45}\b(?:upshift|shift|between gears|(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) gear)\b/i;
const steadyShudder = /\b(?:shudder\w*|rumble strips)\b[^.!?]{0,55}\b(?:steady (?:throttle|speed)|light throttle|same gear)\b/i;
const shudderShiftObservation = /\b(?:stays? in (?:the )?same gear|no gear change|during (?:a |the )?(?:gear change|shift))\b/i;
const harshAutomaticShift = /\b(?:automatic(?: transmission)?\b[^.!?]{0,32}\b(?:shift(?:s|ed|ing)? (?:hard|harshly)|(?:bang|slam)\w* into gear|harsh shifts?)|(?:bang|slam)\w* (?:into|on) (?:an? |the )?(?:upshift|downshift|(?:first|second|third|fourth|fifth|sixth) gear)|harsh (?:upshifts?|downshifts?))\b/i;
const installHistory = /\b(?:transmission (?:was |got )?(?:replaced|installed|rebuilt)|(?:replacement|rebuilt) transmission|transmission (?:replacement|installation|rebuild))\b/i;
const setupObservation = /\b(?:relearn|adaptive learn|calibration|programming|shift adapts)\b/i;
export const transmissionTimingSymptoms = new RegExp([rpmFlare, flareDuringShift, delayInGear, steadyShudder, harshAutomaticShift].map(({ source }) => source).join("|"), "i");
const noDrive = /\b(?:(?:won't|doesn't|cannot|can't) (?:engage|go into) (?:any gear|drive or reverse)|(?:lost drive|stopped moving under its own power)|(?:dash(?:board)?|display|message|warning)\b[^.!?]{0,30}\b(?:do not drive|cannot be driven))\b/i;

export const transmissionStopSource = { label: "Honda owner’s manual example for a do-not-drive warning", href: "https://techinfo.honda.com/rjanisis/pubs/om/ah/AT402525IOM/enu/details/131271047-3664.html" };

export function reportsMisfireCheck(message: string) {
  return [swapReport, movedMisfire, stayedMisfire, compressionReport].some((pattern) => pattern.test(message));
}

export function reportsTransmissionCheck(message: string) {
  return [engineOff, engineRunning, transmissionTimingSymptoms, shudderShiftObservation, clutchEngagementObservation, installHistory, setupObservation, noDrive]
    .some((pattern) => pattern.test(message));
}

export function hasLostTransmissionDrive(message: string) {
  return noDrive.test(message.replace(/\b(?:never|not|hadn't|haven't|hasn't|didn't|has not|have not|did not)\s+(?:lost|stopped)\b/gi, "")
    .replace(/\b(?:no\s+|never saw (?:a )?|didn't see (?:a )?)(?:dash(?:board)? )?(?:message|warning)\b[^.!?]{0,30}\b(?:do not drive|cannot be driven)\b/gi, ""));
}

export function movedMisfireCode(original: string, followUp?: string) {
  if (!/^P030[1-8]$/.test(original) || !followUp) return undefined;
  const clauses = followUp.split(/[.!?]+/).map((clause) => clause.trim()).filter(Boolean);
  for (let index = clauses.length - 1; index >= 0; index--) {
    const clause = clauses[index];
    const observation = /^(?:now\s+(?:the code is\s+)?|(?:the )?code is\s+)?p030[1-8]$/i.test(clause)
      ? [clauses[index - 1], clause].filter(Boolean).join(" ") : clause;
    if (!movedMisfire.test(observation) || negativeMove.test(observation) || stayedMisfire.test(observation)) continue;
    const next = extractDiagnosticCodes(observation).filter((code) => /^P030[1-8]$/.test(code));
    if (next.length === 1 && next[0] !== original) return next[0];
  }
  return undefined;
}

export function misfireLocationEvidence(moved: boolean, coilOnly: boolean) {
  if (!moved) return { detail: "A fault that stays on the original cylinder shifts attention to what stayed with that cylinder.", sources: [cylinderSource] };
  return { detail: coilOnly ? "A misfire that follows the only coil moved makes that coil a stronger suspect."
    : "The fault moved, but the result can only identify a component if the test isolated it.", sources: [coilSource] };
}

export function getMisfireCheckProgress(message: string, nextCode?: string): Pick<ConsumerGuidance, "detail" | "question" | "sources" | "nextChecks"> | undefined {
  if (compressionReport.test(message)) return {
    detail: "Reported low compression makes cylinder sealing a useful lead. The readings and test conditions still need to be compared with the engine’s specifications.",
    nextChecks: ["Share the readings for each cylinder and how the test was performed. Ask the shop to verify the result and use the vehicle’s follow-up procedure to find where pressure is being lost."],
    sources: [cylinderSource],
  };

  const moved = Boolean(nextCode) || message.split(/[.!?]/).some((clause) => movedMisfire.test(clause) && !negativeMove.test(clause));
  const stayed = stayedMisfire.test(message);
  if (moved && stayed) return {
    detail: "The reported results include both a moving fault and a fault on the original cylinder.",
    question: "Which cylinder code was active on the latest test, and which components moved for that test?",
    nextChecks: ["Keep the original and latest scan reports separate so the shop can compare the same conditions."],
    sources: [coilSource],
  };
  if (moved) {
    const coilOnly = /\b(?:(?:swapped|moved) only (?:the )?(?:ignition )?coil|only (?:the )?(?:ignition )?coil (?:was )?(?:swapped|moved)|misfire followed (?:the )?(?:ignition )?coil)\b/i.test(message)
      && !/\b(?:coils?\s+and\s+(?:the )?(?:spark )?plugs?|plug\s+and\s+(?:the )?(?:ignition )?coil)\b/i.test(message);
    return { ...misfireLocationEvidence(true, coilOnly),
      nextChecks: [coilOnly
        ? "Share both cylinder codes and which coil moved. Ask the shop to verify the result and check the connector before choosing a replacement."
        : "Ask the shop which components moved together and how it can isolate them with the vehicle’s test procedure. A move of both the coil and plug leaves both in scope."],
      question: coilOnly ? undefined : "Was only one component moved, or did the coil and spark plug move together?",
    };
  }
  if (stayed) return { ...misfireLocationEvidence(false, false),
    nextChecks: ["Ask the shop which ignition checks passed and whether the plug and wiring were covered. Then ask it to use the vehicle’s fuel-delivery and compression checks to narrow the cause."],
  };
  return undefined;
}

export function getTransmissionCheckProgress(message: string) {
  const clauses = message.split(/[.!?;]|\bbut\b/i);
  const easyOff = clauses.some((part) => engineOff.test(part) && easyShifting.test(part));
  const hardOff = clauses.some((part) => engineOff.test(part) && difficultShifting.test(part));
  const hardRunning = clauses.some((part) => engineRunning.test(part) && difficultShifting.test(part));
  if (easyOff && hardOff) return {
    detail: "The reports for shifting with the engine off disagree.",
    question: "With the vehicle parked and the engine off, did the shifter move normally or still bind in the same gear?",
    sources: [manualSource],
  };
  if (easyOff && hardRunning) return {
      detail: "Easy shifting with the engine off and grinding while it runs gives the shop a useful comparison.",
      nextChecks: ["Share the engine-off and engine-running observations. On a manual transmission, ask the shop to check clutch release and the shift mechanism before assuming the gearbox needs internal work."],
    sources: [manualSource],
  };
  if (hardOff) return {
    detail: "Binding that remains with the engine off calls for checking the shift path itself.",
    nextChecks: ["Tell the shop which gears bind with the engine off. Have it inspect linkage and selector operation before choosing internal transmission parts."],
    sources: [manualSource],
  };
  if (/\b(?:manual(?: transmission)?|stick shift)\b/i.test(message) && rpmFlare.test(message)) return {
    detail: "On a manual, rising RPM without matching speed can be a clutch-slip clue if the gear stayed selected and the pedal was fully released.",
    nextChecks: ["Tell the shop which gear was selected and whether the clutch pedal was fully released. Ask it to check release-system operation and clutch holding capacity before choosing parts."],
    question: clutchEngagementObservation.test(message) ? undefined : "Was it already in gear with the clutch pedal fully released when the RPM rose?",
    sources: [{ label: sachsClutchSlip.title, href: sachsClutchSlip.href }],
  };
  if (delayInGear.test(message)) return {
    detail: "A delay after selecting Drive or Reverse can happen before the transmission receives the command or while it is applying the gear.",
    nextChecks: ["Tell the shop which range is delayed, how long the vehicle had been parked, and whether later engagements behaved differently. A shop can compare the range request, command, and actual engagement."],
    sources: [{ label: gmDelayedEngagement.title, href: gmDelayedEngagement.href }],
  };
  if (rpmFlare.test(message) || flareDuringShift.test(message)) return {
    detail: "The direction of the shift matters. A downshift can raise engine speed as expected. An RPM flare during a commanded upshift calls for comparing the actual ratio with the requested gear.",
    nextChecks: ["Share which shift was involved, whether it was the first shift after parking, and whether it happened again when warm. Ask the shop to compare commanded gear with input and output speeds from the same event."],
    sources: [{ label: gmShiftTrace.title, href: gmShiftTrace.href }],
  };
  if (steadyShudder.test(message)) return {
    detail: "A shudder at steady throttle can come from the converter clutch or another source of vibration. The gear and converter-clutch state during the shudder help narrow it down.",
    nextChecks: ["Share when the shudder occurred on a drive you already took. A shop can compare the vibration with scan data from the same event before choosing a repair."],
    question: shudderShiftObservation.test(message) ? undefined : "Was it holding the same gear when it shuddered, or did it happen during a shift?",
    sources: [{ label: hondaConverterTrace.title, href: hondaConverterTrace.href }],
  };
  if (harshAutomaticShift.test(message) && !/\b(?:manual transmission|stick shift)\b/i.test(message)) {
    const installed = installHistory.test(message);
    const setupReported = setupObservation.test(message);
    return {
      detail: installed
        ? "The timing makes the replacement and setup records worth checking. An external control fault or internal hydraulic fault can also make an automatic shift harshly."
        : "A harsh shift can involve the controls, the fluid pressure that applies a clutch, or the clutch circuit itself. The exact shift helps the shop identify which circuit to check.",
      nextChecks: [
        installed
          ? "Ask the installer to confirm the fitted unit, any required calibration and relearn, fluid level, and the transmission connector. If those checks pass, ask which clutch circuit is involved in the harsh shift and how it was tested."
          : "Tell the shop which shift is harsh and when it happens. Ask it to compare commands and scan data from the event before recommending an internal repair.",
      ],
      question: installed
        ? setupReported ? undefined : "Did the installer document any calibration or relearn required for the replacement?"
        : "Did it begin after any transmission repair or replacement?",
      sources: [gmShiftAdaptation, genesisShiftHarness, fordInternalClutchLeak].map(({ title: label, href }) => ({ label, href })),
    };
  }
  return undefined;
}
