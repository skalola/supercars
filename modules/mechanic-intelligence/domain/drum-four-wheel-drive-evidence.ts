import { verifiedDiagnosticResult, type DiagnosticFamily, type DiagnosticObservationDefinition } from "./mechanic-100-family";
import type { Mechanic100FamilyId } from "./mechanic-100-plan";

const roadVehicle = {
  reviewTrack: "OWNER_TEST",
  architectures: ["GASOLINE", "DIESEL", "HYBRID", "PLUG_IN_HYBRID", "BATTERY_ELECTRIC"],
} as const;
const drumConditions = ["rear-service-drum-brake-confirmed", "affected-corner-and-application-event-confirmed", "applicable-drum-brake-inspection-used"];
const drumOversize = {
  ...verifiedDiagnosticResult("inside-drum-diameter-above-service-limit",
    "The drum's measured inside diameter exceeds the exact service maximum. This records a service-limit failure.", []),
  measurementRequirement: {
    conditions: [...drumConditions, "specified-diameter-measurement-used"],
    readings: [{ id: "drum-brake-inside-diameter", unit: "mm" }],
    comparison: "ANY_ABOVE_MAXIMUM",
  },
  sources: ["hyundaiDrumInspection"],
} as const;
const frictionFault = verifiedDiagnosticResult("shoe-or-drum-friction-fault-localized",
  "The shoe or drum friction surface has a confirmed defect linked to the reproduced sound.",
  [...drumConditions, "shoe-lining-and-drum-surface-inspected", "friction-defect-linked-to-noise"]);
const frictionClear = verifiedDiagnosticResult("drum-friction-path-inspection-clear",
  "The relevant lining, drum and friction-contact checks meet the applicable criteria.",
  [...drumConditions, "shoe-lining-and-drum-surface-inspected", "applicable-friction-path-checks-clear"]);
const mountingFault = verifiedDiagnosticResult("drum-mounting-fit-fault-linked-to-noise",
  "An out-of-spec drum-to-flange fit is isolated and linked to the reproduced complaint.",
  [...drumConditions, "exact-drum-to-flange-fit-verified", "mounting-fit-fault-linked-to-noise"]);
const mountingClear = verifiedDiagnosticResult("drum-mounting-fit-verified",
  "The drum mounting surface and fit satisfy the applicable checks.",
  [...drumConditions, "exact-drum-to-flange-fit-verified", "mounting-fit-within-specification"]);
const releaseFault = verifiedDiagnosticResult("drum-shoe-drag-source-localized",
  "An inspection localizes continued shoe contact after release to the adjuster, return hardware, or actuation path.",
  [...drumConditions, "drag-confirmed-after-brake-release", "shoe-release-source-localized"]);
const releaseClear = verifiedDiagnosticResult("drum-shoe-release-verified",
  "The affected shoes release correctly and the relevant running clearance meets specification.",
  [...drumConditions, "shoe-release-and-running-clearance-confirmed", "no-drag-in-applicable-check"]);

const driveConditions = ["installed-multi-axle-drive-layout-confirmed", "same-turn-binding-event-confirmed",
  "actual-drive-mode-and-surface-documented"];
const lockedModeBind = verifiedDiagnosticResult("binding-limited-to-locked-mode-on-grip",
  "The reproduced binding occurs in a confirmed mechanically locked mode on a high-grip surface and is absent in a permitted mode under comparable conditions.",
  [...driveConditions, "mechanically-locked-mode-confirmed", "binding-absent-in-permitted-mode-at-matched-conditions"]);
const permittedModeBind = verifiedDiagnosticResult("binding-reproduces-in-permitted-drive-mode",
  "Binding reproduces with a verified drive mode suitable for the surface and the requested driveline state.",
  [...driveConditions, "actual-drive-mode-permitted-for-surface", "binding-reproduced-in-permitted-mode"]);
const tireConditions = [...driveConditions, "all-four-rolling-circumferences-measured-as-specified", "specified-cold-pressures-confirmed"];
const tireMismatch = {
  ...verifiedDiagnosticResult("tire-circumference-mismatch-linked-to-binding",
    "The measured rolling circumference difference exceeds the vehicle limit, and a matched assessment links it to the binding.",
    ["tire-mismatch-isolated-as-contributor"]),
  measurementRequirement: {
    conditions: tireConditions,
    readings: [{ id: "max-rolling-circumference-difference", unit: "mm" }],
    comparison: "ANY_ABOVE_MAXIMUM",
  },
} as const satisfies DiagnosticObservationDefinition;
const tiresMatch = {
  ...verifiedDiagnosticResult("tire-circumference-difference-within-limit",
    "The maximum measured rolling circumference difference meets the applicable vehicle limit.", []),
  measurementRequirement: { ...tireMismatch.measurementRequirement, comparison: "ALL_AT_OR_BELOW_MAXIMUM" },
} as const satisfies DiagnosticObservationDefinition;
const transferFault = verifiedDiagnosticResult("coupling-fault-linked-to-binding",
  "Qualified assessment localizes a coupling or transfer-control fault after mode and tire conditions have been verified.",
  [...driveConditions, "actual-drive-mode-permitted-for-surface", "rolling-circumference-within-applicable-limit", "coupling-or-control-fault-localized"]);
const transferClear = verifiedDiagnosticResult("coupling-operation-verified-during-comparison",
  "The coupling or transfer response meets the applicable checks under the conditions where binding was reported.",
  [...driveConditions, "specified-transfer-or-coupling-check-completed", "coupling-response-meets-applicable-criteria"]);

export const drumFourWheelDriveEvidence = {
  "brake-grinding": {
    ...roadVehicle,
    title: "Grinding or scraping at a rear service drum brake",
    competencyIds: ["drum-friction-geometry"],
    requirements: ["Confirm rear service drum brakes at the affected corner. Distinguish grinding during application from drag after the pedal is released."],
    symptomVariants: ["rear drums grind when braking", "scraping at the rear wheel after brake release", "rear drum noise at low speed"],
    relatedSystems: ["wheels-tires", "driveline"],
    contextObservations: [drumOversize],
    hypotheses: [
      { id: "drum-or-shoe-friction-surface-fault", description: "A drum or shoe friction defect may contribute to the sound.",
        supports: [frictionFault], contradicts: [frictionClear], sources: ["hyundaiDrumInspection"] },
      { id: "drum-to-flange-fit-fault", description: "Drum seating or fit at the axle flange may contribute to the noise.",
        supports: [mountingFault], contradicts: [mountingClear], sources: ["toyotaDrumMounting"] },
      { id: "drum-shoe-release-drag", description: "Continued shoe contact after release may cause scraping or heat.",
        supports: [releaseFault], contradicts: [releaseClear], sources: ["hyundaiDrumInspection"] },
    ],
    checks: [{
      id: "review-drum-friction-release-and-mounting", actor: "TECHNICIAN_TEST",
      action: "Review the recorded brake noise alongside separate shoe, drum, release hardware and mounting-fit findings.",
      prerequisite: "Confirm the brake type, corner and application state. Apply the exact drum and shoe service limits.",
      safety: "Leave brake disassembly, lifting and road testing to qualified service.",
      distinguishes: ["drum-or-shoe-friction-surface-fault", "drum-to-flange-fit-fault", "drum-shoe-release-drag"],
      sources: ["hyundaiDrumInspection", "toyotaDrumMounting"],
    }],
    verifiedFinding: "The inspection links the recorded noise to friction surfaces, flange fit, or a shoe release problem.",
    escalation: "Reduced braking, a soft pedal, smoke, or a stop warning takes priority.",
  },
  "four-wheel-drive-binding": {
    ...roadVehicle,
    title: "Four-wheel-drive or AWD driveline binds during turns",
    competencyIds: ["multi-axle-torque"],
    requirements: ["Determine the installed AWD or 4WD architecture and record the actual mode and surface during the binding."],
    symptomVariants: ["4WD hops in a tight turn", "AWD binds after a tire change", "4H shudders on dry pavement"],
    relatedSystems: ["wheels-tires", "transmission"],
    contextObservations: [{
      id: "binding-after-tire-change", kind: "SYMPTOM",
      description: "The owner reports that binding followed tire replacement. The tire match still needs verification.",
      sources: ["stellantisTireCircumference", "subaruTransferBind"],
    }],
    hypotheses: [
      { id: "locked-mode-on-high-grip-surface", description: "A mechanically locked mode on a high-grip surface may create driveline wind-up.",
        supports: [lockedModeBind], contradicts: [permittedModeBind], sources: ["fordPartTime4wd"] },
      { id: "rolling-circumference-mismatch", description: "A measured tire circumference difference may load the coupling during normal operation.",
        supports: [tireMismatch], contradicts: [tiresMatch], sources: ["stellantisTireCircumference", "subaruTransferBind"] },
      { id: "transfer-or-coupling-control-fault", description: "A transfer or coupling fault may keep front-to-rear torque engaged when it should allow a speed difference.",
        supports: [transferFault], contradicts: [transferClear], sources: ["subaruTransferBind"] },
    ],
    checks: [{
      id: "compare-drive-mode-tires-and-coupling", actor: "TECHNICIAN_TEST",
      action: "Review the actual drive mode and road surface, the measured tire match, and any localized coupling findings.",
      prerequisite: "Use the installed driveline's operating instructions and the exact tire and coupling check conditions.",
      safety: "Review existing observations. Leave reproducing binding or testing the coupling to qualified service.",
      distinguishes: ["locked-mode-on-high-grip-surface", "rolling-circumference-mismatch", "transfer-or-coupling-control-fault"],
      sources: ["fordPartTime4wd", "stellantisTireCircumference", "subaruTransferBind"],
    }],
    verifiedFinding: "A controlled comparison identifies a mode-use, tire mismatch, or coupling contribution to the reported binding.",
    escalation: "Loss of drivability or steering control and active stop warnings take priority over routine diagnosis.",
  },
} as const satisfies Partial<Record<Mechanic100FamilyId, DiagnosticFamily>>;
