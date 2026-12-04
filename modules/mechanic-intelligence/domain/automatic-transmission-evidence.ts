import type { DiagnosticFamily, DiagnosticObservationDefinition } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const configuration = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
  transmission: "STEPPED_TORQUE_CONVERTER",
  relatedSystems: ["electrical-electronics", "driveline"],
  escalation: "Loss of drive or a dashboard instruction to stop takes precedence over ordinary diagnostics.",
} as const;
const safety = "Review existing records with the shop. Leave reproducing the symptom and collecting road-test data to qualified service.";
const verifiedResult = (id: string, description: string, requiredTestConditions: readonly string[]): DiagnosticObservationDefinition => ({
  id, description, kind: "TEST_RESULT", requiredTestConditions, requiresVerifiedTest: true,
});
const traceConditions = ["exact-transmission-procedure-used", "symptom-and-signals-on-same-trace", "relevant-operating-conditions-matched"];
const launchConditions = [...traceConditions, "selector-request-module-command-and-engagement-observed",
  "applicable-engagement-timing-reference-used"];
const commandLate = verifiedResult("engagement-command-delayed",
  "The selector request precedes a late engagement command, and the transmission responds within its limit after the command.",
  [...launchConditions, "selector-request-confirmed", "command-late-response-within-limit"]);
const responseLate = verifiedResult("engagement-response-delayed",
  "The module requests engagement on time, but actual engagement is late for that event.",
  [...launchConditions, "command-on-time-response-exceeds-limit"]);
const shiftConditions = [...traceConditions, "command-input-and-output-speed-recorded", "applicable-shift-sequence-reference-used"];
const upshiftFlare = verifiedResult("actual-ratio-lags-commanded-upshift",
  "Input and output speed evidence shows a flare during a commanded upshift with delayed ratio acquisition.",
  [...shiftConditions, "upshift-command-and-flare-aligned", "ratio-transition-outside-applicable-limit"]);
const downshiftResponse = verifiedResult("rpm-rise-follows-commanded-downshift",
  "The recorded RPM rise matches a commanded downshift and the observed ratio transition is within the applicable limit.",
  [...shiftConditions, "commanded-downshift-explains-rpm-rise", "ratio-transition-within-applicable-limit"]);
const shudderConditions = [...traceConditions, "stable-gear-and-comparable-speed-and-load",
  "clutch-state-confirmed-by-scan-data", "same-vibration-compared"];
const shudderTracksClutch = verifiedResult("shudder-tracks-converter-slip-control",
  "The vibration occurs in controlled slip and disappears with the clutch released and with it fully locked.",
  [...shudderConditions, "shudder-reproduced-during-slip-control", "shudder-absent-both-released-and-locked"]);
const shudderPersists = verifiedResult("shudder-persists-outside-converter-slip-control",
  "The same vibration persists with the converter clutch released or fully locked.",
  [...shudderConditions, "same-shudder-present-released-or-locked"]);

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
