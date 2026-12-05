import { observedDiagnosticFamilies } from "./driver-observations";
import type { ConsumerGuidance } from "./consumer-guidance";
import { automaticTransmissionEvidence } from "./automatic-transmission-evidence";
import { drivelineChassisEvidence } from "./driveline-chassis-evidence";
import { engineCombustionEvidence } from "./engine-combustion-evidence";
import { steeringSuspensionEvidence } from "./steering-suspension-evidence";
import { describeFamilyGuidance } from "./family-symptom-guidance";
import { unevenVentSource, readVentTestContext } from "./hvac-measurement-guidance";
import { measurementRevision } from "./measurement-report";

export function getDriverObservationGuidance(symptom: string, followUp?: string): ConsumerGuidance | undefined {
  const report = [symptom, followUp].filter(Boolean).join(". ");
  const current = measurementRevision(report)?.text ?? report;
  if (/^(?:what (?:is|are)|how (?:does|do)|explain|define)\b/.test(current.trim())) return undefined;
  const matches = observedDiagnosticFamilies(current);
  if (matches.size !== 1) return undefined;
  const [kind] = matches;
  if (kind === "unequal-vent-temperature") {
    const different = readVentTestContext(current).mismatch || /\b(?:dial|zone|side) (?:was |is )?set (?:colder|warmer|higher|lower)\b/.test(current);
    return { urgency: "UNDETERMINED", title: "Compare the two front vents at matching settings",
      detail: different ? "The two zones had different settings. That comparison cannot establish a cooling or temperature-door fault." : "A side-to-side difference is useful once both zones are asking for the same temperature.",
      nextChecks: ["Compare corresponding front vents on the same run, with matching temperature and fan settings. Record both outlet readings and units if available."],
      question: followUp || different ? undefined : "Were both zones set alike when you noticed the difference?", pendingCheck: "VENT_TEMPERATURES", sources: [unevenVentSource] };
  }
  if (kind === "steering-wheel-off-center") {
    const family = steeringSuspensionEvidence["steering-wheel-off-center"];
    const tracks = /\b(?:tracks?|drives?|goes) straight\b/.test(current) && !/\b(?:pulls?|drifts?) (?:left|right|to)\b/.test(current);
    return { ...describeFamilyGuidance(family, family.checks[tracks ? 1 : 0]), question: followUp || tracks ? undefined : "Did it track straight on its own, or did you have to hold the wheel there?" };
  }
  if (/\b(?:fully electric|battery electric|bev|my ev)\b/.test(current)) return undefined;
  if (kind === "low-cylinder-compression") return describeFamilyGuidance(engineCombustionEvidence["low-cylinder-compression"]);
  const manual = /\b(?:manual (?:transmission|gearbox)|stick[- ]shift|clutch pedal)\b/.test(current);
  const automatic = /\b(?:automatic|cvt|dual[- ]clutch)\b/.test(current);
  if (kind === "clutch-slip" && manual && !automatic) {
    const family = drivelineChassisEvidence["clutch-slip"];
    return { ...describeFamilyGuidance(family), title: "Check the speed mismatch with the clutch released", pendingCheck: "TRANSMISSION_OBSERVATION",
      question: followUp ? undefined : "Was the same gear engaged and the clutch pedal fully released when the revs rose?" };
  }
  if (kind === "delayed-gear-engagement" && !manual) {
    const family = automaticTransmissionEvidence["delayed-gear-engagement"];
    return { ...describeFamilyGuidance(family), pendingCheck: "TRANSMISSION_OBSERVATION",
      nextChecks: ["Tell the shop which range was slow to engage and whether it behaved differently when warm. Share the time parked and the fitted transmission so it can compare range request and engagement using the applicable procedure."],
      detail: "The delay occurs after selecting a range. Its timing, temperature and the fitted transmission determine which checks apply.",
      question: followUp ? undefined : "Which transmission is fitted, and did it engage normally once warm?" };
  }
  return { urgency: "UNDETERMINED", title: "Identify the transmission and gear state",
    detail: "The next check depends on how the transmission couples the engine to the wheels.",
    question: "Which transmission is fitted, and was it holding one gear or changing gear when this happened?",
    sources: describeFamilyGuidance(drivelineChassisEvidence["clutch-slip"]).sources };
}
