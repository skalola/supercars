import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const configuration = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
  transmission: "STEPPED_TORQUE_CONVERTER",
  relatedSystems: ["electrical-electronics", "driveline"],
  escalation: "Loss of drive or a dashboard instruction to stop takes precedence over ordinary diagnostics.",
} as const;
const safety = "Review existing records with the shop. Leave reproducing the symptom and collecting road-test data to qualified service.";
const traceConditions = ["exact-transmission-procedure-used", "symptom-and-signals-on-same-trace", "relevant-operating-conditions-matched"];
const launchConditions = [...traceConditions, "selector-request-module-command-and-engagement-observed",
  "applicable-engagement-timing-reference-used"];
const commandLate = verifiedDiagnosticResult("engagement-command-delayed",
  "The selector request precedes a late engagement command, and the transmission responds within its limit after the command.",
  [...launchConditions, "selector-request-confirmed", "command-late-response-within-limit"]);
const responseLate = verifiedDiagnosticResult("engagement-response-delayed",
  "The module requests engagement on time, but actual engagement is late for that event.",
  [...launchConditions, "command-on-time-response-exceeds-limit"]);
const shiftConditions = [...traceConditions, "command-input-and-output-speed-recorded", "applicable-shift-sequence-reference-used"];
const upshiftFlare = verifiedDiagnosticResult("actual-ratio-lags-commanded-upshift",
  "Input and output speed evidence shows a flare during a commanded upshift with delayed ratio acquisition.",
  [...shiftConditions, "upshift-command-and-flare-aligned", "ratio-transition-outside-applicable-limit"]);
const downshiftResponse = verifiedDiagnosticResult("rpm-rise-follows-commanded-downshift",
  "The recorded RPM rise matches a commanded downshift and the observed ratio transition is within the applicable limit.",
  [...shiftConditions, "commanded-downshift-explains-rpm-rise", "ratio-transition-within-applicable-limit"]);
const shudderConditions = [...traceConditions, "stable-gear-and-comparable-speed-and-load",
  "clutch-state-confirmed-by-scan-data", "same-vibration-compared"];
const shudderTracksClutch = verifiedDiagnosticResult("shudder-tracks-converter-slip-control",
  "The vibration occurs in controlled slip and disappears with the clutch released and with it fully locked.",
  [...shudderConditions, "shudder-reproduced-during-slip-control", "shudder-absent-both-released-and-locked"]);
const shudderPersists = verifiedDiagnosticResult("shudder-persists-outside-converter-slip-control",
  "The same vibration persists with the converter clutch released or fully locked.",
  [...shudderConditions, "same-shudder-present-released-or-locked"]);
const harshShiftConditions = ["exact-transmission-and-affected-shift-confirmed", "applicable-service-procedure-used", "matched-harsh-shift-event-reviewed"];
const adaptResolved = verifiedDiagnosticResult("harsh-shift-resolved-by-documented-post-install-setup",
  "The shop verified a missing or incorrect required setup and the matched harsh shift resolved after that correction alone.",
  [...harshShiftConditions, "install-and-required-setup-documented", "setup-deficit-verified-before-correction",
    "setup-only-correction-with-matched-recheck", "harsh-shift-no-longer-present"]);
const adaptCleared = verifiedDiagnosticResult("harsh-shift-persists-with-applicable-setup-verified",
  "The applicable calibration and learning requirements are verified and the matched symptom persists.",
  [...harshShiftConditions, "current-calibration-and-required-learn-confirmed", "harsh-shift-persists"]);
const harnessFault = verifiedDiagnosticResult("transmission-external-control-circuit-fault-localized",
  "The affected shift was linked to a localized fault at the external transmission harness or connector.",
  [...harshShiftConditions, "external-circuit-fault-localized-by-test", "affected-command-and-circuit-fault-linked"]);
const harnessClear = verifiedDiagnosticResult("transmission-external-control-circuit-verified",
  "The external control harness meets applicable checks for the affected shift under representative conditions.",
  [...harshShiftConditions, "applicable-external-circuit-passes-under-matched-conditions"]);
const internalLeak = verifiedDiagnosticResult("internal-clutch-apply-circuit-leak-localized",
  "An applicable test isolates an internal hydraulic leak to the clutch apply circuit involved in the affected shift.",
  [...harshShiftConditions, "clutch-apply-sequence-mapped-to-affected-shift", "internal-leak-localized-by-validated-procedure"]);
const internalLeakClear = verifiedDiagnosticResult("affected-clutch-apply-circuit-meets-leak-test",
  "The correctly identified internal clutch apply circuit meets its applicable leak criteria.",
  [...harshShiftConditions, "clutch-apply-sequence-mapped-to-affected-shift", "affected-circuit-passes-validated-leak-test"]);

export const automaticTransmissionEvidence = {
  "delayed-gear-engagement": {
    ...configuration,
    title: "Delayed engagement after selecting Drive or Reverse",
    competencyIds: ["automatic-shift-behavior", "automatic-controls", "transmission-fluid-power"],
    requirements: ["Identify the stepped torque-converter transmission and confirm a delay after selecting Drive or Reverse."],
    symptomVariants: ["takes a few seconds to go into reverse", "waits before it goes into Drive", "first engagement is late after sitting overnight"],
    hypotheses: [
      { id: "delayed-gear-request-or-command", description: "The engagement request or command may arrive late.",
        supports: [commandLate], contradicts: [responseLate], sources: ["gmShiftTrace"] },
      { id: "delayed-apply-response", description: "The engagement response may be late after a valid command.",
        supports: [responseLate], contradicts: [commandLate], sources: ["gmDelayedEngagement", "gmShiftTrace"] },
    ],
    checks: [{
      id: "compare-range-request-and-engagement", actor: "TECHNICIAN_TEST",
      action: "Compare the recorded range request and module command with the actual engagement time for the reported event.",
      prerequisite: "Match the vehicle’s procedure, selected range, temperature, and time parked.",
      safety, distinguishes: ["delayed-gear-request-or-command", "delayed-apply-response"], sources: ["gmDelayedEngagement", "gmShiftTrace"],
    }],
    verifiedFinding: "The report establishes whether the delay occurred before the command or after the command during engagement.",
  },
  "shift-flare": {
    ...configuration,
    title: "Engine speed flares during a shift",
    competencyIds: ["automatic-shift-behavior", "automatic-controls"],
    requirements: ["Identify the stepped torque-converter transmission and the shift or acceleration event."],
    symptomVariants: ["RPM jumps between gears", "revs spike on the 2–3 upshift", "engine races during the shift"],
    contextObservations: [{
      id: "first-cold-upshift-only", kind: "SYMPTOM",
      description: "The flare is reported only on the first upshift after an extended park.",
      sources: ["gmFirstUpshift"],
    }],
    hypotheses: [
      { id: "commanded-upshift-ratio-delay", description: "The transmission may take too long to establish the commanded upshift ratio.",
        supports: [upshiftFlare], contradicts: [downshiftResponse], sources: ["gmShiftTrace", "gmFirstUpshift"] },
      { id: "commanded-downshift-rpm-rise", description: "The RPM increase may correspond to a commanded downshift.",
        supports: [downshiftResponse], contradicts: [upshiftFlare], sources: ["gmShiftTrace"] },
    ],
    checks: [{
      id: "compare-shift-command-with-speed-trace", actor: "TECHNICIAN_TEST",
      action: "Compare the shift command with input and output speed during the same RPM rise.",
      prerequisite: "Identify the direction of the shift and match its temperature and operating conditions to the applicable procedure.",
      safety, distinguishes: ["commanded-upshift-ratio-delay", "commanded-downshift-rpm-rise"], sources: ["gmShiftTrace", "gmFirstUpshift"],
      engineeringAssertionIds: ["ideal-gear-speed-ratio"],
    }],
    verifiedFinding: "The trace separates a late upshift ratio transition from RPM behavior consistent with a commanded downshift.",
  },
  "harsh-shift": {
    ...configuration,
    title: "Harsh shift in a stepped automatic transmission",
    competencyIds: ["automatic-unit-handling", "automatic-internal-reactions", "automatic-shift-behavior"],
    requirements: ["Confirm the exact stepped automatic and whether the event happens moving between gears or when selecting a range from a stop."],
    symptomVariants: ["transmission bangs into third", "hard upshift since the transmission was replaced", "harsh shift even after the relearn"],
    contextObservations: [{
      id: "harsh-shift-after-transmission-install-reported", kind: "SYMPTOM",
      description: "Harsh shifting reportedly began after installation or related service. The timing provides context.",
      sources: ["gmShiftAdaptation"],
    }],
    hypotheses: [
      { id: "post-install-transmission-setup-contribution", description: "Missing or incorrect required post-install setup may contribute to the shift.",
        supports: [adaptResolved], contradicts: [adaptCleared], sources: ["gmShiftAdaptation"] },
      { id: "external-transmission-control-circuit-fault", description: "An external transmission control circuit fault may affect the shift.",
        supports: [harnessFault], contradicts: [harnessClear], sources: ["genesisShiftHarness"] },
      { id: "internal-transmission-clutch-apply-leak", description: "An internal clutch apply circuit may lose hydraulic pressure during the affected shift.",
        supports: [internalLeak], contradicts: [internalLeakClear], sources: ["fordInternalClutchLeak", "fordClutchCircuitTest"] },
    ],
    checks: [
      { id: "review-installed-transmission-setup-and-control", actor: "TECHNICIAN_TEST",
        action: "Review the installation record, applicable calibration and learning status, and circuit checks for the affected shift.",
        prerequisite: "Verify the installed unit and record the shift, load and temperature in the existing shop report.",
        safety, distinguishes: ["post-install-transmission-setup-contribution", "external-transmission-control-circuit-fault"],
        sources: ["gmShiftAdaptation", "genesisShiftHarness"] },
      { id: "verify-internal-clutch-apply-circuit", actor: "TECHNICIAN_TEST",
        action: "Review the result of the applicable internal leak test for the clutch apply circuit involved in the recorded shift.",
        prerequisite: "Identify the applied elements from the exact transmission’s shift sequence and use its validated test.",
        safety, distinguishes: ["internal-transmission-clutch-apply-leak"], sources: ["fordInternalClutchLeak", "fordClutchCircuitTest"],
        engineeringAssertionIds: ["ideal-gear-speed-ratio"] },
    ],
    verifiedFinding: "A matched comparison verifies a setup contribution, a localized external circuit fault, or a qualifying leak in the relevant internal clutch apply circuit.",
  },
  "torque-converter-shudder": {
    ...configuration,
    title: "Shudder during steady light-load driving",
    competencyIds: ["automatic-shift-behavior", "transmission-fluid-power", "automatic-controls"],
    requirements: ["Confirm a stepped automatic with a lock-up torque-converter clutch and identify the recorded vibration."],
    symptomVariants: ["feels like rumble strips at steady throttle", "shudders in the same gear on light throttle"],
    hypotheses: [
      { id: "converter-clutch-slip-control-shudder", description: "The shudder may be associated with converter clutch slip control.",
        supports: [shudderTracksClutch], contradicts: [shudderPersists], sources: ["gmConverterShudder", "hondaConverterTrace"] },
      { id: "vibration-independent-of-converter-slip", description: "Another source of vibration may warrant investigation.",
        supports: [shudderPersists], contradicts: [shudderTracksClutch], sources: ["gmConverterShudder", "hondaConverterTrace"] },
    ],
    checks: [{
      id: "compare-recorded-converter-clutch-states", actor: "TECHNICIAN_TEST",
      action: "Review the vibration and scan trace against the recorded converter clutch states.",
      prerequisite: "Use comparable speed and load in the same gear and confirm actual clutch state in the shop’s scan data.",
      safety, distinguishes: ["converter-clutch-slip-control-shudder", "vibration-independent-of-converter-slip"],
      sources: ["gmConverterShudder", "hondaConverterTrace"],
    }],
    verifiedFinding: "A qualified comparison establishes whether the vibration tracks converter clutch slip control or persists outside it.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
