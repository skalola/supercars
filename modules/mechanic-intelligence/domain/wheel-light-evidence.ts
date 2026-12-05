import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const roadVehicle = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
} as const;
const wheelConditions = ["same-complaint-noise-reproduced", "speed-load-and-road-conditions-accounted-for", "applicable-wheel-end-procedure-used"];
const localizedBearing = verifiedDiagnosticResult("wheel-bearing-noise-localized-at-corner",
  "A verified comparison localizes the reproduced noise to a specific bearing.",
  [...wheelConditions, "wheel-end-compared-with-other-corners-and-nearby-sources", "bearing-source-confirmed"]);
const bearingComparisonClear = verifiedDiagnosticResult("bearing-comparison-clear-during-noise",
  "The relevant bearings meet the applicable comparison while the reported noise is present.",
  [...wheelConditions, "wheel-end-compared-with-other-corners-and-nearby-sources", "suspected-bearing-sources-excluded"]);
const localizedTire = verifiedDiagnosticResult("noise-follows-tire-or-wheel-assembly",
  "During a permitted matched comparison, the noise follows or disappears with the suspect tire or wheel assembly.",
  [...wheelConditions, "controlled-compatible-wheel-or-tire-comparison", "wheel-or-tire-source-isolated"]);
const tireComparisonClear = verifiedDiagnosticResult("matched-tire-and-wheel-comparison-clear",
  "The same noise persists after a matched comparison rules out the suspect tire or wheel assembly.",
  [...wheelConditions, "controlled-compatible-wheel-or-tire-comparison", "suspect-tire-or-wheel-assembly-excluded"]);

const lampConditions = ["exact-lamp-type-and-circuit-layout-confirmed", "affected-function-and-side-confirmed", "findings-match-commanded-failure"];
const validSupplyConditions = [...lampConditions, "specified-loaded-circuit-check-used", "power-and-ground-meet-applicable-limits"];
const feedFault = verifiedDiagnosticResult("lamp-power-or-ground-fault-localized",
  "The lamp circuit has a localized feed, ground, or connector defect under the applicable load.",
  [...lampConditions, "specified-loaded-circuit-check-used", "feed-ground-or-connector-defect-localized"]);
const feedValid = verifiedDiagnosticResult("lamp-power-and-ground-verified-under-load",
  "Power and ground satisfy the applicable checks while the commanded symptom is present.",
  validSupplyConditions);
const lampFault = verifiedDiagnosticResult("lamp-or-local-driver-fault-localized",
  "A verified function check localizes the fault to the lamp or its local driver with valid inputs.",
  [...validSupplyConditions, "required-control-signal-valid", "lamp-or-local-driver-test-confirms-fault"]);
const lampWorks = verifiedDiagnosticResult("lamp-function-verified-with-valid-inputs",
  "The affected lamp function works in the applicable isolated assessment with valid inputs.",
  [...lampConditions, "required-control-signal-valid", "lamp-function-passes-isolated-test"]);
const commandFault = verifiedDiagnosticResult("lamp-control-path-fault-localized",
  "The required request or command does not reach the lamp as specified, and the control fault is localized.",
  [...validSupplyConditions, "required-control-signal-fails-applicable-check", "control-path-fault-localized"]);
const commandValid = verifiedDiagnosticResult("lamp-control-function-verified",
  "The required lamp control reaches the lamp and satisfies the applicable criteria during the failed event.",
  [...lampConditions, "required-control-signal-valid"]);

export const wheelLightEvidence = {
  "wheel-bearing-noise": {
    ...roadVehicle,
    title: "Road-speed humming or growling near a wheel",
    competencyIds: ["axle-load-and-backlash", "wheel-tire-uniformity"],
    requirements: ["Identify the affected axle or suspected wheel end and distinguish the noise from braking, engine speed, or an acceleration-only vibration."],
    symptomVariants: ["hum gets louder with speed", "growl changes in a turn", "sounds like a wheel bearing"],
    relatedSystems: ["driveline", "steering-suspension", "brakes"],
    contextObservations: [{
      id: "wheel-noise-changes-with-turning", kind: "SYMPTOM",
      description: "A road-speed noise changes when the vehicle turns. This records a possible load relationship.",
      sources: ["audiWheelNoise", "hyundaiBearingLocalization"],
    }],
    hypotheses: [
      { id: "wheel-end-bearing-noise", description: "A wheel-end bearing may be the source of the noise.",
        supports: [localizedBearing], contradicts: [bearingComparisonClear], sources: ["hyundaiBearingLocalization", "audiWheelNoise"] },
      { id: "tire-or-wheel-rolling-noise", description: "A tire or wheel assembly may be producing the road-speed noise.",
        supports: [localizedTire], contradicts: [tireComparisonClear], sources: ["mazdaWheelNoiseComparison", "audiWheelNoise"] },
    ],
    checks: [{
      id: "review-wheel-end-and-tire-noise-comparison", actor: "TECHNICIAN_TEST",
      action: "Compare the recorded noise across the relevant wheel ends and check whether a qualified tire or wheel comparison changes the same noise.",
      prerequisite: "Reproduce the complaint and match speed and surface. Treat the driver's perceived side as context.",
      safety: "Use existing observations. Leave road testing, wheel changes, and lifting to qualified service.",
      distinguishes: ["wheel-end-bearing-noise", "tire-or-wheel-rolling-noise"],
      sources: ["hyundaiBearingLocalization", "mazdaWheelNoiseComparison", "audiWheelNoise"],
    }],
    verifiedFinding: "A reproducible comparison and qualified inspection localize the source before any assembly is selected.",
    escalation: "Loss of steering control or visibly unsafe wheel or tire condition takes priority.",
  },
  "lighting-circuit-failure": {
    ...roadVehicle,
    title: "Exterior lighting function fails",
    competencyIds: ["visibility-circuit-control", "loaded-circuit-behavior"],
    requirements: ["Identify the affected function, side and exact lamp architecture, including bulb versus LED and any separate controller."],
    symptomVariants: ["one low beam is out", "both headlights stopped working", "headlight flickers after switching on"],
    relatedSystems: ["starting-charging"],
    contextObservations: [{
      id: "single-light-function-affected", kind: "SYMPTOM",
      description: "The reported failure affects one lighting function on one side.",
      sources: ["gmHalogenLamp", "nissanLedLamp"],
    }],
    hypotheses: [
      { id: "lighting-feed-ground-or-connector-fault", description: "A feed, ground, or connector problem may prevent the lamp from operating.",
        supports: [feedFault], contradicts: [feedValid], sources: ["gmHalogenLamp", "mitsubishiLampControl"] },
      { id: "local-lamp-or-driver-fault", description: "The lamp or its local driver may fail with otherwise valid inputs.",
        supports: [lampFault], contradicts: [lampWorks], sources: ["gmHalogenLamp", "nissanLedLamp"] },
      { id: "lighting-command-path-fault", description: "The required request or control signal may fail to reach the lamp.",
        supports: [commandFault], contradicts: [commandValid], sources: ["mitsubishiLampControl", "nissanLedLamp"] },
    ],
    checks: [{
      id: "compare-lamp-inputs-and-output", actor: "TECHNICIAN_TEST",
      action: "Review the commanded function, supply and ground under the specified load, and any required control signal before testing the lamp itself.",
      prerequisite: "Use the wiring diagram and diagnostic procedure for the exact lamp assembly and vehicle.",
      safety: "Keep the vehicle parked when required lights are unavailable for the conditions. Leave electrical probing and high-voltage lamp systems to qualified service.",
      distinguishes: ["lighting-feed-ground-or-connector-fault", "local-lamp-or-driver-fault", "lighting-command-path-fault"],
      sources: ["gmHalogenLamp", "nissanLedLamp", "mitsubishiLampControl"],
    }],
    verifiedFinding: "The matched test distinguishes a power, ground, connector, control path, or local lamp/driver fault.",
    escalation: "Loss of required lighting in low visibility, electrical smoke, or an active stop warning takes priority.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
