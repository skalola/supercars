import { verifiedDiagnosticResult, type DiagnosticFamily } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const timingConditions = ["exact-engine-bank-and-cam-confirmed", "applicable-synchronization-procedure-used", "finding-matches-correlation-event"];
const baseTimingOut = verifiedDiagnosticResult("base-mechanical-cam-timing-outside-spec",
  "A qualified mechanical reference shows the cam is out of phase with the crankshaft in the specified base state.",
  [...timingConditions, "specified-base-timing-state-confirmed", "base-mechanical-timing-outside-vehicle-spec"]);
const baseTimingVerified = verifiedDiagnosticResult("base-mechanical-cam-timing-verified",
  "Mechanical cam timing matches the engine reference in the specified base state.",
  [...timingConditions, "specified-base-timing-state-confirmed", "base-mechanical-timing-within-vehicle-spec"]);
const referenceShifted = verifiedDiagnosticResult("cam-crank-sensor-reference-fault-isolated",
  "The mechanical phase is correct, and the position target or signal path is independently identified as the source of the mismatch.",
  [...timingConditions, "base-mechanical-timing-within-vehicle-spec", "position-reference-fault-localized"]);
const referenceVerified = verifiedDiagnosticResult("cam-crank-position-reference-verified",
  "The applicable position targets and signal path satisfy their checks during the relevant event.",
  [...timingConditions, "position-target-and-signal-path-checked", "position-reference-matches-applicable-criteria"]);
const phaseControlFault = verifiedDiagnosticResult("variable-cam-control-fault-isolated",
  "A repeatable requested-versus-actual cam response mismatch is linked to a verified variable cam control fault.",
  [...timingConditions, "base-mechanical-timing-within-vehicle-spec", "position-reference-verified",
    "requested-and-actual-cam-response-compared", "variable-cam-control-fault-localized"]);
const phaseControlVerified = verifiedDiagnosticResult("variable-cam-control-response-verified",
  "Cam response matches the requested movement under the specified checks for the reported conditions.",
  [...timingConditions, "requested-and-actual-cam-response-compared", "cam-control-response-within-vehicle-spec"]);

const releaseConditions = ["electronic-parking-brake-architecture-confirmed", "exact-vehicle-release-procedure-used",
  "findings-match-reported-release-event"];
const releaseInhibited = verifiedDiagnosticResult("parking-brake-release-inhibit-confirmed",
  "The module withheld a release request because a required condition was unmet or reported incorrectly.",
  [...releaseConditions, "release-prerequisite-failure-verified", "module-inhibit-correlated-with-unmet-input"]);
const commandSent = verifiedDiagnosticResult("parking-brake-release-command-confirmed",
  "Applicable release conditions were met and the module issued its release command during the event.",
  [...releaseConditions, "applicable-release-prerequisites-met", "release-output-command-confirmed"]);
const electricalFailure = verifiedDiagnosticResult("parking-brake-output-fault-isolated",
  "The release command was issued and a fault was isolated in the electrical path supplying the actuator or inside its electrical drive.",
  [...releaseConditions, "release-output-command-confirmed", "actuator-drive-circuit-tested-under-applicable-load",
    "actuator-electrical-path-defect-localized"]);
const driveVerified = verifiedDiagnosticResult("parking-brake-electrical-drive-verified",
  "The correct command and electrical drive reach the actuator and meet the checks for the affected release event.",
  [...releaseConditions, "release-output-command-confirmed", "actuator-drive-circuit-tested-under-applicable-load",
    "actuator-electrical-drive-within-vehicle-spec"]);
const mechanicalBind = verifiedDiagnosticResult("parking-brake-mechanical-bind-isolated",
  "A correctly supplied release attempt fails to move the mechanism as specified, and inspection localizes the bind.",
  [...releaseConditions, "actuator-electrical-drive-within-vehicle-spec", "mechanical-binding-source-confirmed"]);
const mechanismClear = verifiedDiagnosticResult("parking-brake-mechanism-movement-verified",
  "Inspection confirms the relevant mechanical parts meet the applicable movement and release checks.",
  [...releaseConditions, "affected-mechanical-path-inspected", "mechanical-travel-and-release-within-vehicle-spec"]);

export const timingParkingBrakeEvidence = {
  "cam-crank-correlation": {
    title: "Camshaft and crankshaft correlation code",
    reviewTrack: "OWNER_TEST",
    architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID"],
    competencyIds: ["head-valve-motion", "engine-control-feedback"],
    requirements: ["Identify the exact cam and bank, engine timing layout, and whether the engine uses variable cam control."],
    symptomVariants: ["P0016 after timing work", "cam and crank sync fault", "P0017 came back after replacing a sensor"],
    relatedSystems: ["electrical-electronics", "lubrication"],
    contextObservations: [{
      id: "cam-crank-correlation-code-recorded", kind: "TEST_RESULT",
      description: "The module reports an out-of-range relationship between position references.",
      sources: ["gmCamReference"],
    }],
    hypotheses: [
      { id: "base-mechanical-timing-error", description: "The mechanical timing relationship may be out of specification.",
        supports: [baseTimingOut], contradicts: [baseTimingVerified], sources: ["vwTimingSlip", "gmCamReference"] },
      { id: "cam-crank-position-reference-error", description: "A position target or signal path may misreport actual mechanical phase.",
        supports: [referenceShifted], contradicts: [referenceVerified], sources: ["gmCamReference"] },
      { id: "variable-cam-control-error", description: "Variable cam timing may respond incorrectly even when base timing is correct.",
        supports: [phaseControlFault], contradicts: [phaseControlVerified], sources: ["gmCamActuatorOil"] },
    ],
    checks: [{
      id: "review-base-timing-and-position-reference", actor: "TECHNICIAN_TEST",
      action: "Review the engine's base timing, recorded position signals, and requested versus actual cam response if applicable.",
      prerequisite: "Use the exact bank, cam, operating state and engine reference. Treat calibration applicability as a separate check.",
      safety: "Review saved diagnostic records. Leave rotating engine and timing component work to qualified service.",
      distinguishes: ["base-mechanical-timing-error", "cam-crank-position-reference-error", "variable-cam-control-error"],
      sources: ["vwTimingSlip", "gmCamReference", "gmCamActuatorOil"],
    }],
    verifiedFinding: "The recorded checks isolate a base timing error, a position reference fault, or a variable cam response fault.",
    escalation: "A correlation code with a new loud timing-area rattle or an active stop warning takes priority over further running.",
  },
  "parking-brake-release-failure": {
    title: "Electronic parking brake fails to release",
    reviewTrack: "OWNER_TEST",
    architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
    competencyIds: ["stationary-brake-hold", "loaded-circuit-behavior"],
    requirements: ["Confirm an electronic parking brake and distinguish an automatic release issue from continued engagement after a valid release request."],
    symptomVariants: ["electronic parking brake won't release", "parking brake motor sounds but the brake stays on", "electric handbrake won't disengage"],
    relatedSystems: ["electrical-electronics", "starting-charging"],
    contextObservations: [{
      id: "parking-brake-warning-recorded", kind: "SYMPTOM",
      description: "An electronic parking brake warning is reported. Actual engagement needs a separate observation.",
      sources: ["hondaParkingBrakeWarning"],
    }],
    hypotheses: [
      { id: "parking-brake-release-inhibited", description: "A release requirement or input may prevent the module from commanding release.",
        supports: [releaseInhibited], contradicts: [commandSent], sources: ["hondaParkingBrakeConditions"] },
      { id: "parking-brake-electrical-drive-fault", description: "A circuit or actuator electrical fault may prevent movement despite a valid command.",
        supports: [electricalFailure], contradicts: [driveVerified], sources: ["gmParkingBrakeResistance", "volvoParkingBrakeMovement"] },
      { id: "parking-brake-mechanical-bind", description: "A mechanical bind may prevent release despite a correctly supplied command.",
        supports: [mechanicalBind], contradicts: [mechanismClear], sources: ["volvoParkingBrakeMovement"] },
    ],
    checks: [{
      id: "review-parking-brake-release-event", actor: "TECHNICIAN_TEST",
      action: "Review release prerequisites, the module command and actuator electrical and mechanical findings for the same event.",
      prerequisite: "Match the electronic parking brake layout, module state and exact vehicle procedure.",
      safety: "Keep the vehicle parked if the brake remains applied. Leave service release and lifting to qualified assistance.",
      distinguishes: ["parking-brake-release-inhibited", "parking-brake-electrical-drive-fault", "parking-brake-mechanical-bind"],
      sources: ["hondaParkingBrakeConditions", "gmParkingBrakeResistance", "volvoParkingBrakeMovement"],
    }],
    verifiedFinding: "Documented inspection identifies an inhibited release, electrical drive fault, or mechanical bind.",
    escalation: "A brake that remains applied, vehicle stop warning, or unsafe roll risk takes priority.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
